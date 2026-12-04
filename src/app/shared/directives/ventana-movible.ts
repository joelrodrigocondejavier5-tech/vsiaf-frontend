import { AfterViewInit, Directive, ElementRef, HostListener, inject, input } from '@angular/core';

/**
 * Hace que una ventana se pueda mover arrastrando su barra de título,
 * como en el VSIAF original.
 *
 * Uso:  <div class="mi-ventana" appVentanaMovible barra=".mi-barra"> ... </div>
 */
@Directive({
  selector: '[appVentanaMovible]',
})
export class VentanaMovible implements AfterViewInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Selector de la barra que se agarra para mover la ventana. */
  readonly barra = input<string>('.window-top-label');

  /** Distancia desde arriba (en px) con la que aparece la ventana. */
  readonly arriba = input<number>(140);

  private moviendo = false;
  private dx = 0;
  private dy = 0;

  ngAfterViewInit(): void {
    const e = this.el.nativeElement;

    const ancho = e.offsetWidth;
    const alto = e.offsetHeight;

    // El menú lateral mide ~230px en pantallas grandes
    const menu = window.innerWidth > 900 ? 230 : 0;

    const left = Math.max(8, menu + (window.innerWidth - menu - ancho) / 2);
    const top = Math.max(0, Math.min(this.arriba(), window.innerHeight - alto - 8));

    e.style.position = 'fixed';
    e.style.margin = '0';
    e.style.left = `${left}px`;
    e.style.top = `${top}px`;
  }

  @HostListener('pointerdown', ['$event'])
  empezar(ev: PointerEvent): void {
    const objetivo = ev.target as HTMLElement;

    if (!objetivo.closest(this.barra())) {
      return;
    }

    const r = this.el.nativeElement.getBoundingClientRect();

    this.moviendo = true;
    this.dx = ev.clientX - r.left;
    this.dy = ev.clientY - r.top;

    ev.preventDefault();
  }

  @HostListener('document:pointermove', ['$event'])
  mover(ev: PointerEvent): void {
    if (!this.moviendo) {
      return;
    }

    const e = this.el.nativeElement;

    const left = Math.min(
      Math.max(ev.clientX - this.dx, -e.offsetWidth + 80),
      window.innerWidth - 80
    );
    const top = Math.min(Math.max(ev.clientY - this.dy, 0), window.innerHeight - 30);

    e.style.left = `${left}px`;
    e.style.top = `${top}px`;
  }

  @HostListener('document:pointerup')
  soltar(): void {
    this.moviendo = false;
  }
}
