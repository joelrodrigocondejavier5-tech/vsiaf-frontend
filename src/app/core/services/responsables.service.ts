
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';

export interface Responsable {
  id?: number;
  entidad?: string;
  unidad?: string;
  codOfic: number;
  codResp?: number;
  nomResp: string;
  cargo: string;
  observ?: string;
  ci: string;
  feult?: string;
  usuar?: string;
  codExp: number;
  apiEstado?: number;
  estadoDescripcion?: string;
  oficina?: any;
}

export interface ResponsableRequest {
  codOfic: number;
  nomResp: string;
  cargo: string;
  ci: string;
  codExp: number;
  observ?: string;
}

export interface Oficina {
  id: number;
  codOficina: string;
  codUnidad: string;
  nombreOficina: string;
  observacion?: string;
  activo: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ResponsablesService {
  private readonly http = inject(HttpClient);

  // Dirección centralizada de la API
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  private readonly apiUrl = `${this.baseUrl}/api/responsables`;
  private readonly oficinasUrl = `${this.baseUrl}/api/oficinas`;

  // GET: listar responsables
  listarResponsables(): Observable<Responsable[]> {
    return this.http.get<Responsable[]>(this.apiUrl);
  }

  // POST: crear responsable
  crearResponsable(datos: ResponsableRequest): Observable<Responsable> {
    return this.http.post<Responsable>(this.apiUrl, datos);
  }

  // PUT: modificar responsable
  modificarResponsable(
    id: number,
    datos: ResponsableRequest
  ): Observable<Responsable> {
    return this.http.put<Responsable>(
      `${this.apiUrl}/${id}`,
      datos
    );
  }

  // PATCH: activar responsable
  activarResponsable(id: number): Observable<Responsable> {
    return this.http.patch<Responsable>(
      `${this.apiUrl}/${id}/activar`,
      {}
    );
  }

  // PATCH: inactivar responsable
  inactivarResponsable(id: number): Observable<Responsable> {
    return this.http.patch<Responsable>(
      `${this.apiUrl}/${id}/inactivar`,
      {}
    );
  }

  // GET: listar oficinas
  listarOficinas(): Observable<Oficina[]> {
    return this.http.get<Oficina[]>(this.oficinasUrl);
  }
}
