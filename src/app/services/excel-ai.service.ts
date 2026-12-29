import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { environment } from '../../environments/environment';
import { Transaction, TransactionType } from '../models/transaction.model';

export type ProposedAction = 'register' | 'skip_duplicate' | 'review';

export interface ProposedExcelEntry {
  id: string;
  selected: boolean;
  title: string;
  amount: number;
  date: Date;
  category: string;
  type: TransactionType;
  action: ProposedAction;
  reason: string;
}

export interface ExcelAnalysisResult {
  summary: string;
  source: 'ai-backend' | 'ai-assistant' | 'local-analyzer';
  entries: ProposedExcelEntry[];
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: { name: string; rows: Record<string, any>[] }[];
}

const CATEGORIES = [
  'Ingresos Operativos',
  'Gastos Operativos',
  'Activo Corriente',
  'Activo No Corriente',
  'Pasivo Corriente',
  'Pasivo No Corriente',
  'Patrimonio',
  'Otros',
];

@Injectable({ providedIn: 'root' })
export class ExcelAiService {
  private url = environment.url;

  constructor(private http: HttpClient) {}

  async parseWorkbook(file: File): Promise<ParsedWorkbook> {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheets = workbook.SheetNames.map(name => {
      const sheet = workbook.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
      return { name, rows };
    }).filter(s => s.rows.length > 0);

    return { fileName: file.name, sheets };
  }

  async analyzeSheet(
    rows: Record<string, any>[],
    sheetName: string,
    clientId: string,
    existingTransactions: Transaction[]
  ): Promise<ExcelAnalysisResult> {
    const limitedRows = rows.slice(0, 100);

    // 1. Try existing ai/client-assistant endpoint with structured JSON prompt
    try {
      const prompt = [
        `Analiza estas filas de Excel (hoja "${sheetName}") para contabilidad.`,
        `Devuelve SOLO JSON válido con formato: {"summary":"...","entries":[{"title":"...","amount":123.45,"category":"...","type":"income|expense|asset|liability|equity","reason":"..."}]}.`,
        `Categorías válidas: ${CATEGORIES.join(', ')}.`,
        `Filas: ${JSON.stringify(limitedRows.slice(0, 30))}`,
      ].join('\n');

      const resp = await firstValueFrom(
        this.http.post<any>(this.url + 'ai/client-assistant', {
          idcliente: clientId,
          question: prompt,
          mode: 'chat',
        })
      );

      const rawReply: string = resp?.data?.reply ?? '';
      const jsonMatch = rawReply.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed?.entries) && parsed.entries.length > 0) {
          return {
            summary: parsed.summary || `La IA clasificó ${parsed.entries.length} filas de "${sheetName}".`,
            source: 'ai-assistant',
            entries: this.normalizeEntries(parsed.entries, existingTransactions),
          };
        }
      }
    } catch {
      // Fallback to deterministic local accounting analyzer
    }

    // 3. Deterministic accounting analyzer (always works, zero hallucinated math)
    return this.analyzeLocally(limitedRows, sheetName, existingTransactions);
  }

  private normalizeEntries(
    rawEntries: any[],
    existingTransactions: Transaction[]
  ): ProposedExcelEntry[] {
    return rawEntries
      .map((item, idx) => {
        const title = String(item.title || item.descripcion || `Movimiento ${idx + 1}`).trim();
        const amount = Math.abs(this.parseAmount(item.amount ?? item.monto ?? 0));
        const type = this.normalizeType(item.type);
        const category = CATEGORIES.includes(item.category)
          ? item.category
          : this.defaultCategoryForType(type);
        const isDuplicate = this.isDuplicate(title, amount, existingTransactions);
        const action: ProposedAction = isDuplicate
          ? 'skip_duplicate'
          : amount <= 0
            ? 'review'
            : 'register';

        return {
          id: `xl_${Date.now()}_${idx}`,
          selected: action === 'register',
          title,
          amount,
          date: item.date ? new Date(item.date) : new Date(),
          category,
          type,
          action,
          reason: isDuplicate
            ? 'Posible duplicado detectado en libros'
            : item.reason || 'Clasificado automáticamente según contexto contable',
        };
      })
      .filter(e => e.title.length > 0);
  }

  private analyzeLocally(
    rows: Record<string, any>[],
    sheetName: string,
    existingTransactions: Transaction[]
  ): ExcelAnalysisResult {
    const entries: ProposedExcelEntry[] = [];

    rows.forEach((row, idx) => {
      const normalized: Record<string, any> = {};
      for (const [k, v] of Object.entries(row)) {
        normalized[k.trim().toLowerCase()] = v;
      }

      const title = String(
        this.pickFirst(normalized, [
          'descripcion', 'descripción', 'concepto', 'detalle', 'cuenta', 'nombre', 'titulo', 'título', 'movimiento', 'referencia',
        ]) || ''
      ).trim();

      const rawDebe = this.parseAmount(this.pickFirst(normalized, ['debe', 'cargo', 'egreso', 'gasto', 'salida']));
      const rawHaber = this.parseAmount(this.pickFirst(normalized, ['haber', 'abono', 'ingreso', 'entrada']));
      const rawMonto = this.parseAmount(
        this.pickFirst(normalized, ['monto', 'importe', 'total', 'valor', 'cantidad', 'saldo', 'precio'])
      );

      let amount = Math.abs(rawMonto);
      let inferredType: TransactionType | null = null;

      if (amount === 0 && (rawDebe !== 0 || rawHaber !== 0)) {
        if (rawHaber > 0) {
          amount = Math.abs(rawHaber);
          inferredType = 'income';
        } else {
          amount = Math.abs(rawDebe);
          inferredType = 'expense';
        }
      } else if (rawMonto < 0) {
        inferredType = 'expense';
      }

      const rawType = String(this.pickFirst(normalized, ['tipo', 'naturaleza', 'clase']) || '');
      const rawCat = String(this.pickFirst(normalized, ['categoria', 'categoría', 'rubro', 'grupo']) || '');
      const rawDate = this.pickFirst(normalized, ['fecha', 'date', 'dia', 'día']);

      const type = rawType
        ? this.normalizeType(rawType)
        : inferredType ?? this.inferTypeFromText(`${title} ${rawCat}`);

      const category = CATEGORIES.includes(rawCat)
        ? rawCat
        : this.defaultCategoryForType(type);

      if (!title && amount === 0) return;

      const finalTitle = title || `Asiento fila ${idx + 2}`;
      const duplicate = this.isDuplicate(finalTitle, amount, existingTransactions);
      const action: ProposedAction = duplicate
        ? 'skip_duplicate'
        : amount <= 0
          ? 'review'
          : 'register';

      entries.push({
        id: `xl_${Date.now()}_${idx}`,
        selected: action === 'register',
        title: finalTitle,
        amount,
        date: rawDate instanceof Date && !isNaN(rawDate.getTime()) ? rawDate : new Date(),
        category,
        type,
        action,
        reason: duplicate
          ? 'Ya existe un movimiento similar en la contabilidad'
          : amount <= 0
            ? 'Monto en 0: revisar antes de registrar'
            : `Clasificado como ${this.typeLabel(type)} (${category})`,
      });
    });

    const toRegister = entries.filter(e => e.action === 'register').length;
    const duplicates = entries.filter(e => e.action === 'skip_duplicate').length;

    return {
      summary: `Se analizaron ${rows.length} filas de "${sheetName}". Se proponen ${toRegister} asiento(s) nuevo(s)` +
        (duplicates > 0 ? ` y se detectaron ${duplicates} posible(s) duplicado(s).` : '.'),
      source: 'local-analyzer',
      entries,
    };
  }

  private pickFirst(obj: Record<string, any>, keys: string[]): any {
    for (const k of keys) {
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        return obj[k];
      }
    }
    return undefined;
  }

  private parseAmount(val: any): number {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (typeof val === 'string') {
      const cleaned = val.replace(/[$,\sMXN]/gi, '');
      const n = parseFloat(cleaned);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  }

  private normalizeType(raw: string): TransactionType {
    const v = String(raw || '').toLowerCase().trim();
    if (v.includes('ingres') || v === 'income' || v.includes('venta') || v.includes('cobro')) return 'income';
    if (v.includes('gast') || v.includes('egres') || v === 'expense' || v.includes('compra') || v.includes('pago')) return 'expense';
    if (v.includes('activ') || v === 'asset' || v.includes('banco') || v.includes('caja')) return 'asset';
    if (v.includes('pasiv') || v === 'liability' || v.includes('deuda') || v.includes('prestamo')) return 'liability';
    if (v.includes('capit') || v.includes('patrim') || v === 'equity') return 'equity';
    return 'expense';
  }

  private inferTypeFromText(text: string): TransactionType {
    const t = text.toLowerCase();
    if (/venta|ingreso|factura emitida|cobro|honorario|servicio prestado/.test(t)) return 'income';
    if (/banco|caja|efectivo|inventario|equipo|mobiliario|activo|cuenta por cobrar/.test(t)) return 'asset';
    if (/préstamo|prestamo|crédito|credito|proveedor|impuesto por pagar|pasivo|deuda/.test(t)) return 'liability';
    if (/capital|patrimonio|aportación|aportacion|utilidad retenida/.test(t)) return 'equity';
    return 'expense';
  }

  private defaultCategoryForType(type: TransactionType): string {
    switch (type) {
      case 'income': return 'Ingresos Operativos';
      case 'cost': return 'Costos Directos';
      case 'expense': return 'Gastos Operativos';
      case 'asset': return 'Activo Corriente';
      case 'liability': return 'Pasivo Corriente';
      case 'equity': return 'Patrimonio';
      default: return 'Gastos Operativos';
    }
  }

  private typeLabel(type: TransactionType): string {
    switch (type) {
      case 'income': return 'Ingreso';
      case 'cost': return 'Costo';
      case 'expense': return 'Gasto';
      case 'asset': return 'Activo';
      case 'liability': return 'Pasivo';
      case 'equity': return 'Patrimonio';
      default: return 'Gasto';
    }
  }

  private isDuplicate(title: string, amount: number, existing: Transaction[]): boolean {
    const normTitle = title.toLowerCase().trim();
    return existing.some(
      tx => tx.title.toLowerCase().trim() === normTitle && Math.abs(tx.amount - amount) < 0.01
    );
  }
}
