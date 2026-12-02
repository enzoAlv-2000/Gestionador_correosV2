import { Contacto } from '../domain/models/Contacto';
import { Correo } from '../domain/models/Correo';
import { GestorCorreos } from './GestorCorreos';

export interface ResultadoEnvio {
  correoEnviado: Correo;
  entregados: ReadonlyArray<string>;
  noRegistrados: ReadonlyArray<string>;
}

interface CuentaUsuario {
  usuario: Contacto;
  gestor: GestorCorreos;
}

/**
 * Coordina el intercambio real de correos entre usuarios registrados dentro del sistema.
 * Cada usuario posee su propio GestorCorreos independiente y recibe copias aisladas.
 */
export class ServidorCorreos {
  private readonly cuentas: Map<string, CuentaUsuario>;

  constructor() {
    this.cuentas = new Map<string, CuentaUsuario>();
  }

  registrarUsuario(
    usuario: Contacto,
    gestorPersonalizado?: GestorCorreos
  ): GestorCorreos {
    const clave = usuario.correo.toLowerCase();
    if (this.cuentas.has(clave)) {
      throw new Error(`El usuario con correo "${usuario.correo}" ya esta registrado en el servidor.`);
    }

    const gestor = gestorPersonalizado ?? new GestorCorreos();
    this.cuentas.set(clave, { usuario, gestor });
    return gestor;
  }

  estaRegistrado(email: string): boolean {
    if (!email) return false;
    return this.cuentas.has(email.trim().toLowerCase());
  }

  obtenerGestor(email: string): GestorCorreos {
    const clave = email ? email.trim().toLowerCase() : '';
    const cuenta = this.cuentas.get(clave);
    if (!cuenta) {
      throw new Error(`No existe ningun usuario registrado con el correo "${email}".`);
    }
    return cuenta.gestor;
  }

  listarUsuarios(): ReadonlyArray<Contacto> {
    return Array.from(this.cuentas.values()).map((c) => c.usuario);
  }

  enviar(emailRemitente: string, correo: Correo): ResultadoEnvio {
    const gestorRemitente = this.obtenerGestor(emailRemitente);
    this.validarRemitente(emailRemitente, correo);
    this.validarEntregaPosible(correo);
    gestorRemitente.enviar(correo);
    return this.distribuirADestinatarios(correo);
  }

  enviarBorrador(emailRemitente: string, idBorrador: string): ResultadoEnvio {
    const gestorRemitente = this.obtenerGestor(emailRemitente);
    const borrador = gestorRemitente.obtenerBorrador(idBorrador);
    if (!borrador) {
      throw new Error(`No se encontro el borrador con id "${idBorrador}".`);
    }
    // Valida antes de mover el borrador a Enviados, asi un error no deja el envio a medias
    const correoPrevio = borrador.aCorreo();
    this.validarRemitente(emailRemitente, correoPrevio);
    this.validarEntregaPosible(correoPrevio);

    const correoEnviado = gestorRemitente.enviarBorrador(idBorrador);
    return this.distribuirADestinatarios(correoEnviado);
  }

  // Impide que un usuario envie un correo haciendose pasar por otro
  private validarRemitente(emailRemitente: string, correo: Correo): void {
    if (correo.remitente.correo !== emailRemitente.trim().toLowerCase()) {
      throw new Error(
        `El remitente del correo ("${correo.remitente.correo}") no coincide con el usuario que lo envia ("${emailRemitente}").`
      );
    }
  }

  // Comprueba antes de entregar que ningun destinatario ya tenga un correo con ese ID,
  // para que el envio sea "todo o nada" y no quede entregado solo a una parte
  private validarEntregaPosible(correo: Correo): void {
    for (const email of this.destinatariosUnicos(correo)) {
      const cuenta = this.cuentas.get(email);
      if (cuenta && cuenta.gestor.obtenerUbicacion(correo.id)) {
        throw new Error(
          `El destinatario "${email}" ya tiene un correo con ID "${correo.id}".`
        );
      }
    }
  }

  // Quita destinatarios repetidos y al propio remitente (su copia ya queda en Enviados)
  private destinatariosUnicos(correo: Correo): string[] {
    const remitente = correo.remitente.correo.toLowerCase();
    const unicos = new Set(correo.destinatarios.map((d) => d.correo.toLowerCase()));
    unicos.delete(remitente);
    return Array.from(unicos);
  }

  private distribuirADestinatarios(correo: Correo): ResultadoEnvio {
    const entregados: string[] = [];
    const noRegistrados: string[] = [];

    for (const email of this.destinatariosUnicos(correo)) {
      const cuentaDestino = this.cuentas.get(email);

      if (cuentaDestino) {
        // Entrega una copia independiente para que las acciones de un usuario no afecten a los demas
        cuentaDestino.gestor.recibir(correo.clonar());
        entregados.push(email);
      } else {
        noRegistrados.push(email);
      }
    }

    return {
      correoEnviado: correo,
      entregados,
      noRegistrados,
    };
  }
}