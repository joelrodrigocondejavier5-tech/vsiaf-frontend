import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  Oficina,
  Responsable,
  ResponsablesService,
} from '@core/services/responsables.service';
import { VentanaMovible } from '../../shared/directives/ventana-movible';

export interface ActivoFijo {
  codigo: string;
  codigoAdi: string;
  descripcion: string;
  grupo: string;
  auxiliar: string;
  codOfic: number | null;
  idResp: number | null;
  cargo: string;
  estadoActivo: string;
  observaciones: string;
  depreciar: boolean;
  actualizar: boolean;
  idBien: string;
  orgFinanciador: string;
  nroConvenio: string;
  costoInicial: number;
  depAcuInicial: number;
  factorActual: number;
  vida: number;
  incDia: number;
  incMes: number;
  incAnio: number;
  estado: 'ELABORADO' | 'APROBADO';
}

type ClaveNumerica =
  | 'costoInicial'
  | 'depAcuInicial'
  | 'factorActual'
  | 'vida'
  | 'incDia'
  | 'incMes'
  | 'incAnio';

type Dialogo = {
  mensaje: string;
  tipo: 'error' | 'info' | 'confirm';
  alAceptar?: () => void;
};

const MESES = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE',
];

@Component({
  selector: 'app-activos-fijos',
  imports: [FormsModule, VentanaMovible],
  templateUrl: './activos-fijos.html',
  styleUrl: './activos-fijos.scss',
})
export class ActivosFijos implements OnInit {

  private readonly service = inject(ResponsablesService);
  private readonly router = inject(Router);

  readonly unidadCodigo = '1';
  readonly unidadDescripcion = 'ADMINISTRACION CENTRAL';
  readonly indiceUfv = 2.35998;

  // Listas de ejemplo (luego se pueden cambiar por las tablas reales de los DBF)
  readonly grupos = [
    'MUEBLES Y ENSERES DE OFICINA',
    'EQUIPO DE COMPUTACION',
    'EQUIPO DE OFICINA Y MUEBLES',
    'VEHICULOS',
    'MAQUINARIA Y EQUIPO',
  ];
  readonly auxiliares = ['MUEBLES', 'COMPUTADORAS', 'IMPRESORAS', 'OTROS'];
  readonly estadosActivo = ['Bueno', 'Regular', 'Malo'];
  readonly financiadores = ['111', '112', '113', '114', '115'];

  // ===== DATOS QUE VIENEN DE TU API (RELACIÓN CON OFICINAS Y RESPONSABLES) =====
  readonly oficinas = signal<Oficina[]>([]);
  readonly responsables = signal<Responsable[]>([]);

  // ===== ACTIVOS (por ahora en memoria, hasta tener el endpoint) =====
  readonly activos = signal<ActivoFijo[]>([]);
  readonly indice = signal<number>(-1);
  readonly modo = signal<'ver' | 'nuevo' | 'modificar'>('nuevo');
  readonly form = signal<ActivoFijo>(this.vacio());

  // "CALCULADOS A"
  readonly calcDia = signal<number>(new Date().getDate());
  readonly calcMes = signal<number>(new Date().getMonth() + 1);
  readonly calcAnio = signal<number>(new Date().getFullYear());

  readonly dialogo = signal<Dialogo | null>(null);

  // ===== VALORES CALCULADOS =====
  readonly soloLectura = computed(() => this.modo() === 'ver');
  readonly hayRegistro = computed(() => this.activos().length > 0 && this.indice() >= 0);

  readonly responsablesOficina = computed(() => {
    const cod = this.form().codOfic;

    if (cod === null) {
      return [];
    }

    return this.responsables().filter(
      (r) => Number(r.codOfic ?? r.oficina?.codOficina) === cod
    );
  });

  readonly porcDeprecia = computed(() => {
    const vida = this.form().vida;
    return vida > 0 ? 100 / vida : 0;
  });

  readonly valorActual = computed(() => this.form().costoInicial * this.form().factorActual);

  // Fórmulas básicas (no son las del VSIAF real)
  readonly depGestion = computed(() => 0);
  readonly depAcumulada = computed(() => this.form().depAcuInicial + this.depGestion());
  readonly valorNeto = computed(() => this.valorActual() - this.depAcumulada());

  readonly nombreMes = computed(() => MESES[this.calcMes() - 1] ?? '');

  // ==========================================
  // INICIO: TRAER OFICINAS Y RESPONSABLES DE LA API
  // ==========================================

  ngOnInit(): void {
    this.service.listarOficinas().subscribe({
      next: (data) => this.oficinas.set(data),
      error: () => this.mostrar('No se pudieron cargar las oficinas.'),
    });

    this.service.listarResponsables().subscribe({
      next: (data) => this.responsables.set(data),
      error: () => this.mostrar('No se pudieron cargar los responsables.'),
    });
  }

  // ==========================================
  // FORMULARIO
  // ==========================================

  private vacio(): ActivoFijo {
    const h = new Date();

    return {
      codigo: '',
      codigoAdi: '',
      descripcion: '',
      grupo: '',
      auxiliar: '',
      codOfic: null,
      idResp: null,
      cargo: '',
      estadoActivo: 'Bueno',
      observaciones: '',
      depreciar: true,
      actualizar: true,
      idBien: '',
      orgFinanciador: '',
      nroConvenio: '',
      costoInicial: 0,
      depAcuInicial: 0,
      factorActual: 1,
      vida: 10,
      incDia: h.getDate(),
      incMes: h.getMonth() + 1,
      incAnio: h.getFullYear(),
      estado: 'ELABORADO',
    };
  }

  set<K extends keyof ActivoFijo>(clave: K, valor: ActivoFijo[K]): void {
    this.form.update((f) => ({ ...f, [clave]: valor }));
  }

  setNum(clave: ClaveNumerica, valor: unknown): void {
    this.form.update((f) => ({ ...f, [clave]: Number(valor) || 0 }));
  }

  elegirOficina(codOfic: number | null): void {
    this.form.update((f) => ({ ...f, codOfic, idResp: null, cargo: '' }));
  }

  elegirResponsable(id: number | null): void {
    const resp = this.responsables().find((r) => r.id === id);

    this.form.update((f) => ({
      ...f,
      idResp: id,
      cargo: resp?.cargo ?? '',
    }));
  }

  // ==========================================
  // BOTONES DE LA DERECHA
  // ==========================================

  guardar(): void {
    const f = this.form();
    const codigo = f.codigo.trim().toUpperCase();

    if (!codigo) {
      return this.mostrar('El codigo no debe estar vacio.');
    }
    if (!f.descripcion.trim()) {
      return this.mostrar('La descripcion no debe estar vacia.');
    }
    if (!f.grupo) {
      return this.mostrar('Se debe seleccionar un grupo.');
    }
    if (f.codOfic === null) {
      return this.mostrar('Se debe seleccionar una oficina.');
    }
    if (f.idResp === null) {
      return this.mostrar('Se debe seleccionar un responsable.');
    }
    if (f.costoInicial <= 0) {
      return this.mostrar('El costo inicial debe ser mayor a cero.');
    }

    const lista = [...this.activos()];
    const i = this.indice();
    const repetido = lista.some(
      (a, j) => a.codigo === codigo && !(this.modo() === 'modificar' && j === i)
    );

    if (repetido) {
      return this.mostrar('El activo ya fue registrado.');
    }

    const registro: ActivoFijo = { ...f, codigo };

    if (this.modo() === 'nuevo') {
      lista.push(registro);
      this.indice.set(lista.length - 1);
    } else {
      lista[i] = registro;
    }

    this.activos.set(lista);
    this.form.set(registro);
    this.modo.set('ver');
  }

  modificar(): void {
    if (!this.hayRegistro()) {
      return;
    }
    this.modo.set('modificar');
  }

  duplicar(): void {
    if (!this.hayRegistro()) {
      return;
    }

    this.form.set({ ...this.form(), codigo: '', estado: 'ELABORADO' });
    this.modo.set('nuevo');
  }

  transferir(): void {
    if (!this.hayRegistro()) {
      return;
    }

    this.modo.set('modificar');
    this.mostrar('Seleccione la nueva oficina y el nuevo responsable y presione Guardar.', 'info');
  }

  buscar(): void {
    const texto = window.prompt('Codigo del activo a buscar:');

    if (texto === null) {
      return;
    }

    const i = this.activos().findIndex((a) => a.codigo === texto.trim().toUpperCase());

    if (i < 0) {
      this.mostrar('No se encontro el activo.');
      return;
    }

    this.mostrarRegistro(i);
  }

  eliminar(): void {
    if (!this.hayRegistro()) {
      return;
    }

    this.confirmar('Esta seguro de eliminar este activo?', () => {
      const lista = this.activos().filter((_, j) => j !== this.indice());
      this.activos.set(lista);

      if (lista.length === 0) {
        this.indice.set(-1);
        this.form.set(this.vacio());
        this.modo.set('nuevo');
      } else {
        this.mostrarRegistro(Math.min(this.indice(), lista.length - 1));
      }
    });
  }

  cancelar(): void {
    if (this.hayRegistro()) {
      this.mostrarRegistro(this.indice());
    } else {
      this.form.set(this.vacio());
      this.modo.set('nuevo');
    }
  }

  // ==========================================
  // BARRA DE ABAJO
  // ==========================================

  private mostrarRegistro(i: number): void {
    this.indice.set(i);
    this.form.set({ ...this.activos()[i] });
    this.modo.set('ver');
  }

  primero(): void {
    this.mostrarRegistro(0);
  }

  anterior(): void {
    this.mostrarRegistro(Math.max(0, this.indice() - 1));
  }

  siguiente(): void {
    this.mostrarRegistro(Math.min(this.activos().length - 1, this.indice() + 1));
  }

  ultimo(): void {
    this.mostrarRegistro(this.activos().length - 1);
  }

  aprobar(): void {
    if (!this.hayRegistro() || this.form().estado === 'APROBADO') {
      return;
    }

    const lista = [...this.activos()];
    lista[this.indice()] = { ...lista[this.indice()], estado: 'APROBADO' };

    this.activos.set(lista);
    this.mostrarRegistro(this.indice());
  }

  hoy(): void {
    const h = new Date();

    this.calcDia.set(h.getDate());
    this.calcMes.set(h.getMonth() + 1);
    this.calcAnio.set(h.getFullYear());
  }

  salir(): void {
    this.router.navigateByUrl('/home');
  }

  // ==========================================
  // VENTANITAS
  // ==========================================

  mostrar(mensaje: string, tipo: 'error' | 'info' = 'error'): void {
    this.dialogo.set({ mensaje, tipo });
  }

  confirmar(mensaje: string, alAceptar: () => void): void {
    this.dialogo.set({ mensaje, tipo: 'confirm', alAceptar });
  }

  aceptarDialogo(): void {
    const d = this.dialogo();

    this.dialogo.set(null);
    d?.alAceptar?.();
  }

  cancelarDialogo(): void {
    this.dialogo.set(null);
  }
}