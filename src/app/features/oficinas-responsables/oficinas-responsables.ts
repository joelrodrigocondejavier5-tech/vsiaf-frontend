import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  Responsable,
  ResponsableRequest,
  ResponsablesService,
} from '@core/services/responsables.service';
import { VentanaMovible } from '../../shared/directives/ventana-movible';

@Component({
  selector: 'app-oficinas-responsables',
  imports: [FormsModule, VentanaMovible],
  templateUrl: './oficinas-responsables.html',
  styleUrl: './oficinas-responsables.scss',
})
export class OficinasResponsables implements OnInit {

  private readonly service = inject(ResponsablesService);
  private readonly router = inject(Router);

  // ==========================================
  // DEPARTAMENTOS SEGÚN CLA_DEPTS.DBF
  // ==========================================

  readonly departamentos = [
    { codigo: 1, desc: 'CHUQUISACA', sigla: 'CHQ' },
    { codigo: 2, desc: 'LA PAZ', sigla: 'LPZ' },
    { codigo: 3, desc: 'COCHABAMBA', sigla: 'CBB' },
    { codigo: 4, desc: 'ORURO', sigla: 'ORU' },
    { codigo: 5, desc: 'POTOSI', sigla: 'PTS' },
    { codigo: 6, desc: 'TARIJA', sigla: 'TAR' },
    { codigo: 7, desc: 'SANTA CRUZ', sigla: 'SCZ' },
    { codigo: 8, desc: 'BENI', sigla: 'BEN' },
    { codigo: 9, desc: 'PANDO', sigla: 'PAN' },
    { codigo: 10, desc: 'OTROS', sigla: 'OTR' },
  ];

  // ==========================================
  // DATOS PRINCIPALES
  // ==========================================

  readonly oficinas = signal<any[]>([]);
  readonly responsables = signal<Responsable[]>([]);

  readonly selectedCodOfic = signal<number>(1);
  readonly selectedResp = signal<Responsable | null>(null);

  readonly modo = signal<'ver' | 'nuevo' | 'modificar'>('ver');

  readonly cargando = signal<boolean>(false);

  readonly mensajeOk = signal<string>('');
  readonly mensajeError = signal<string>('');

  // ==========================================
  // ENCABEZADO DE LA UNIDAD
  // ==========================================

  readonly unidadCodigo = '1';
  readonly unidadDescripcion = 'ADMINISTRACION CENTRAL';

  // ==========================================
  // VENTANA EMERGENTE ESTILO VSIAF
  // ==========================================

  readonly dialogoAbierto = signal<boolean>(false);
  readonly dialogoTitulo = signal<string>('V.S.I.A.F');
  readonly dialogoMensaje = signal<string>('');
  readonly dialogoTipo = signal<'error' | 'info'>('error');

  mostrarDialogo(
    mensaje: string,
    tipo: 'error' | 'info' = 'error'
  ): void {
    this.dialogoTitulo.set('VSIAF');
    this.dialogoMensaje.set(mensaje);
    this.dialogoTipo.set(tipo);
    this.dialogoAbierto.set(true);
  }

  cerrarDialogo(): void {
    this.dialogoAbierto.set(false);
  }
    private enfocarNombre(): void {
    setTimeout(() => {
      document.getElementById('inlineNombre')?.focus();
    }, 50);
  }
  // ==========================================
  // CAMPOS DEL FORMULARIO
  // ==========================================

  readonly formCodOfic = signal<number>(1);
  readonly formNomResp = signal<string>('');
  readonly formCargo = signal<string>('');
  readonly formCi = signal<string>('');
  readonly formCodExp = signal<number | null>(null);
  readonly formObserv = signal<string>('');

  // ==========================================
  // OFICINA SELECCIONADA
  // ==========================================

  readonly oficinaActual = computed(() => {
    const cod = Number(this.selectedCodOfic());

    return this.oficinas().find(
      (o) => this.getOficinaCodigo(o) === cod
    ) ?? null;
  });

  // ==========================================
  // RESPONSABLES FILTRADOS POR OFICINA
  // ==========================================

  readonly responsablesFiltrados = computed(() => {
    const lista = this.responsables();
    const cod = Number(this.selectedCodOfic());

    return lista
      .filter((r) => {
        const rCod = Number(
          r.codOfic ??
          r.oficina?.codOficina ??
          r.oficina?.id ??
          1
        );
        return rCod === cod;
      })
      .sort((a, b) => Number(a.codResp ?? 0) - Number(b.codResp ?? 0));
  });

  // ==========================================
  // SIGUIENTE CÓDIGO DE RESPONSABLE
  // ==========================================

  readonly siguienteCodigo = computed(() => {
    const lista = this.responsablesFiltrados();

    if (lista.length === 0) {
      return 1;
    }

    const maxCod = Math.max(
      ...lista.map((r) => Number(r.codResp ?? 0))
    );

    return maxCod + 1;
  });

  // ==========================================
  // FILAS VACÍAS DE LA TABLA
  // ==========================================

  readonly filasVacias = computed(() => {
    const ocupadas =
      this.responsablesFiltrados().length +
      (this.modo() === 'nuevo' ? 1 : 0);

    const faltantes = Math.max(0, 8 - ocupadas);

    return Array.from(
      { length: faltantes },
      (_, i) => i
    );
  });

  // ==========================================
  // INICIALIZACIÓN
  // ==========================================

  ngOnInit(): void {
    this.cargarDatos();
  }

  // ==========================================
  // CARGAR OFICINAS Y RESPONSABLES
  // ==========================================

  cargarDatos(): void {

    this.cargando.set(true);
    this.limpiarAlertas();

    // CONSULTAR OFICINAS
    this.service.listarOficinas().subscribe({

      next: (data) => {

        this.oficinas.set(data ?? []);

        if (data && data.length > 0) {

          const existe = data.some(
            (o) =>
              this.getOficinaCodigo(o) ===
              Number(this.selectedCodOfic())
          );

          if (!existe) {
            this.selectedCodOfic.set(
              this.getOficinaCodigo(data[0])
            );
          }

        }

      },

      error: (err) => {
        this.mensajeError.set(
          'No se pudieron consultar las oficinas.'
        );
        console.error('Error al consultar oficinas:', err);
      },

    });

    // CONSULTAR RESPONSABLES
    this.service.listarResponsables().subscribe({

      next: (data) => {

        this.responsables.set(data ?? []);

        this.cargando.set(false);

        const filtrados = this.responsablesFiltrados();
        const sel = this.selectedResp();

        if (sel?.id) {

          const actualizado =
            filtrados.find((r) => r.id === sel.id) ??
            filtrados[0] ??
            null;

          this.selectedResp.set(actualizado);

        } else {

          this.selectedResp.set(
            filtrados[0] ?? null
          );

        }

      },

      error: (err) => {

        this.cargando.set(false);

        this.mensajeError.set(
          'No se pudo conectar con la API. Verifica que IntelliJ IDEA esté ejecutándose.'
        );

        console.error('Error al consultar responsables:', err);

      },

    });

  }

  // ==========================================
  // CAMBIAR OFICINA
  // ==========================================

  cambiarOficina(valor: number): void {

    this.selectedCodOfic.set(Number(valor));

    this.formCodOfic.set(Number(valor));

    const filtrados = this.responsablesFiltrados();

    this.selectedResp.set(
      filtrados[0] ?? null
    );

  }

  // ==========================================
  // SELECCIONAR RESPONSABLE
  // ==========================================

    seleccionarFila(resp: Responsable): void {

    if (this.modo() === 'nuevo') {
      return;
    }

    if (this.modo() === 'modificar') {

      // Si ya se está editando esta fila, no hacer nada
      if (this.selectedResp()?.id === resp.id) {
        return;
      }

      this.selectedResp.set(resp);
      this.cargarFormulario(resp);
      this.enfocarNombre();
      return;

    }

    this.selectedResp.set(resp);
    this.limpiarAlertas();

  }

  // ==========================================
  // COMPROBAR SI SE ESTÁ MODIFICANDO
  // ==========================================

  estaEditando(resp: Responsable): boolean {

    return (
      this.modo() === 'modificar' &&
      this.selectedResp()?.id === resp.id
    );

  }

  // ==========================================
  // TECLAS ENTER Y ESCAPE
  // ==========================================

  onKeyDown(event: KeyboardEvent): void {

    if (event.key === 'Enter') {

      event.preventDefault();
      this.onGuardar();

    } else if (event.key === 'Escape') {

      event.preventDefault();
      this.onDeshacer();

    }

  }

  // ==========================================
  // NUEVO RESPONSABLE
  // ==========================================

  onNuevo(): void {

    this.limpiarAlertas();

    this.formCodOfic.set(
      Number(this.selectedCodOfic())
    );

    this.formNomResp.set('');
    this.formCargo.set('');
    this.formCi.set('');
    this.formCodExp.set(null);
    this.formObserv.set('');

    this.modo.set('nuevo');
    this.enfocarNombre();
  }

  // ==========================================
  // MODIFICAR RESPONSABLE
  // ==========================================

    onModificar(): void {

    this.limpiarAlertas();

    const sel = this.selectedResp();

    this.modo.set('modificar');

    if (sel) {
      this.cargarFormulario(sel);
      this.enfocarNombre();
    }

  }

  private cargarFormulario(r: Responsable): void {

    this.formCodOfic.set(
      Number(r.codOfic ?? r.oficina?.codOficina ?? this.selectedCodOfic())
    );

    this.formNomResp.set(r.nomResp ?? '');
    this.formCargo.set(r.cargo ?? '');
    this.formCi.set(r.ci ?? '');
    this.formCodExp.set(Number(r.codExp ?? 5));
    this.formObserv.set(r.observ ?? '');

  }

  // ==========================================
  // GUARDAR RESPONSABLE
  // ==========================================

  onGuardar(): void {

    this.limpiarAlertas();

    const nombre = this.formNomResp().trim().toUpperCase();
    const cargo = this.formCargo().trim().toUpperCase();
    const ci = this.formCi().trim().toUpperCase();
    const codExp = this.formCodExp();

    // VALIDACIONES (mismos mensajes que el VSIAF)
    if (!nombre) {
      this.mostrarDialogo('El responsable ya fue registrado.');
      return;
    }

    if (!cargo) {
      this.mostrarDialogo('El cargo no debe estar vacio.');
      return;
    }

    if (!ci) {
      this.mostrarDialogo('La cedula no debe estar vacia.');
      return;
    }
        if (!ci) {
      this.mostrarDialogo('La cedula no debe estar vacia.');
      return;
    }

    if (ci.length < 6) {
      this.mostrarDialogo('La cedula debe al menos tener 6 digitos.');
      return;
    }

    if (
      codExp === null ||
      !this.departamentos.some((d) => d.codigo === codExp)
    ) {
      this.mostrarDialogo('Se debe seleccionar un lugar de expedicion.');
      return;
    }

    // RESPONSABLE REPETIDO (mismo nombre y mismo CI en la oficina)
    const idActual =
      this.modo() === 'modificar' ? this.selectedResp()?.id : undefined;
    const codOfic = Number(this.formCodOfic());

        const duplicado = this.responsables().some(
      (r) =>
        r.id !== idActual &&
        (r.ci ?? '').trim().toUpperCase() === ci
    );
    if (duplicado) {
      this.mostrarDialogo('El responsable ya fue registrado.');
      return;
    }

    const payload: ResponsableRequest = {
      codOfic: codOfic,
      nomResp: nombre,
      cargo: cargo,
      ci: ci,
      codExp: codExp,
      observ: this.formObserv().trim().toUpperCase(),
    };

    this.cargando.set(true);

    // POST: CREAR
    if (this.modo() === 'nuevo') {

      this.service.crearResponsable(payload).subscribe({
        next: (creado) => {
          this.modo.set('ver');
          this.selectedResp.set(creado);
          this.cargarDatos();
        },
        error: (err) => {
          this.cargando.set(false);
          this.mostrarDialogo(this.extraerError(err));
        },
      });

    }

    // PUT: MODIFICAR
    else if (this.modo() === 'modificar' && this.selectedResp()?.id) {

      const id = this.selectedResp()!.id!;

      this.service.modificarResponsable(id, payload).subscribe({
        next: (editado) => {
          this.modo.set('ver');
          this.selectedResp.set(editado);
          this.cargarDatos();
        },
        error: (err) => {
          this.cargando.set(false);
          this.mostrarDialogo(this.extraerError(err));
        },
      });

    }
  }

  // ==========================================
  // DESHACER
  // ==========================================

  onDeshacer(): void {

    this.modo.set('ver');

    this.limpiarAlertas();

  }

  // ==========================================
  // ACTIVAR RESPONSABLE
  // ==========================================

  onActivar(): void {

    const sel = this.selectedResp();

    if (!sel?.id) {
      return;
    }

    this.limpiarAlertas();

    this.cargando.set(true);

    this.service.activarResponsable(sel.id).subscribe({

      next: () => {

        this.mostrarDialogo(
          'Responsable activado correctamente.',
          'info'
        );

        this.cargarDatos();

      },

      error: (err) => {

        this.cargando.set(false);

        this.mostrarDialogo(
          this.extraerError(err)
        );

      },

    });

  }

  // ==========================================
  // INACTIVAR RESPONSABLE
  // ==========================================

  onInactivar(): void {

    const sel = this.selectedResp();

    if (!sel?.id) {
      return;
    }

    this.limpiarAlertas();

    this.cargando.set(true);

    this.service.inactivarResponsable(sel.id).subscribe({

      next: () => {

        this.mostrarDialogo(
          'Responsable inactivado correctamente.',
          'info'
        );

        this.cargarDatos();

      },

      error: (err) => {

        this.cargando.set(false);

        this.mostrarDialogo(
          this.extraerError(err)
        );

      },

    });

  }

  // ==========================================
  // SALIR
  // ==========================================

  onSalir(): void {

    this.router.navigateByUrl('/home');

  }

  // ==========================================
  // OBTENER SIGLA DEL DEPARTAMENTO
  // ==========================================

  getSigla(codExp: number | string | null | undefined): string {

    if (codExp === null || codExp === undefined || codExp === '') {
      return '';
    }

    const depto = this.departamentos.find(
      (d) =>
        d.codigo === Number(codExp) ||
        d.sigla === String(codExp).toUpperCase()
    );

    return depto ? depto.sigla : String(codExp);

  }

  // ==========================================
  // CÓDIGO DE OFICINA
  // ==========================================

  getOficinaCodigo(o: any): number {

    return Number(
      o?.codOficina ??
      o?.codOfic ??
      o?.id ??
      1
    );

  }

  // ==========================================
  // NOMBRE DE OFICINA
  // ==========================================

  getOficinaNombre(o: any): string {

    return (
      o?.nombreOficina ||
      o?.nomOficina ||
      o?.nomOfic ||
      o?.nombre ||
      o?.descripcion ||
      'OFICINA ' + this.getOficinaCodigo(o)
    );

  }

  // ==========================================
  // ESTADO DE OFICINA
  // ==========================================

  getOficinaEstado(o: any): string {

    if (typeof o?.activo === 'boolean') {

      return o.activo ? 'ACTIVO' : 'INACTIVO';

    }

    return Number(o?.apiEstado) === 1
      ? 'ACTIVO'
      : 'INACTIVO';

  }

  // ==========================================
  // OBSERVACIÓN DE OFICINA
  // ==========================================

  getOficinaObserv(o: any): string {

    return o?.observacion || o?.observ || '';

  }

  // ==========================================
  // LIMPIAR ALERTAS
  // ==========================================

  private limpiarAlertas(): void {

    this.mensajeOk.set('');
    this.mensajeError.set('');

  }

  // ==========================================
  // EXTRAER MENSAJE DE ERROR
  // ==========================================

  private extraerError(err: any): string {

    if (typeof err?.error === 'string') {
      return err.error;
    }

    if (err?.error?.message) {
      return err.error.message;
    }

    if (err?.error?.error) {
      return err.error.error;
    }

    return 'Ocurrió un error al realizar la operación.';

  }

  
}

