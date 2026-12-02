import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';
import { Filtro } from '../../../src/domain/filtros/Filtro';
import { and, not } from '../../../src/domain/filtros/Predicados';
import {
  asuntoContiene,
  estaLeido,
  remitenteConDominio,
} from '../../../src/domain/filtros/PredicadosCorreo';

describe('Pruebas requeridas AE4', () => {
  let servidor: ServidorCorreos;
  let remitente: Contacto;
  let gestorRemitente: GestorCorreos;
  let destinatarios: Contacto[];
  let gestores: GestorCorreos[];

  beforeEach(() => {
    servidor = new ServidorCorreos();
    remitente = new Contacto('Profesor', 'profesor@ucp.edu.ar');
    gestorRemitente = servidor.registrarUsuario(remitente);
    destinatarios = [
      new Contacto('Ana', 'ana@ucp.edu.ar'),
      new Contacto('Bruno', 'bruno@gmail.com'),
      new Contacto('Carla', 'carla@ucp.edu.ar'),
    ];
    gestores = destinatarios.map((d) => servidor.registrarUsuario(d));
  });

  function crearCorreo(id: string, asunto = 'Aviso'): Correo {
    return new Correo({
      id,
      asunto,
      cuerpo: 'Contenido del correo.',
      remitente,
      destinatarios,
    });
  }

  it('1. Envio: un correo a tres destinatarios llega a la Entrada de cada uno y a Enviados del remitente', () => {
    const correo = crearCorreo('tres-1', 'Trabajo practico');

    const resultado = servidor.enviar(remitente.correo, correo);

    expect(resultado.entregados).toEqual(['ana@ucp.edu.ar', 'bruno@gmail.com', 'carla@ucp.edu.ar']);
    expect(resultado.noRegistrados).toEqual([]);

    const enviados = gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS);
    expect(enviados).toHaveLength(1);
    expect(enviados[0].id).toBe('tres-1');

    for (const gestor of gestores) {
      const entrada = gestor.obtenerBandeja(TipoBandeja.ENTRADA);
      expect(entrada).toHaveLength(1);
      expect(entrada[0].id).toBe('tres-1');
      expect(entrada[0].asunto).toBe('Trabajo practico');
      expect(entrada[0].remitente.correo).toBe('profesor@ucp.edu.ar');
      expect(entrada[0].leido).toBe(false);
      // Cada uno tiene su propia copia, no el mismo objeto
      expect(entrada[0]).not.toBe(correo);
    }
  });

  it('2. Eliminacion: borrar la copia de un destinatario la pasa a sus Eliminados sin afectar a los demas', () => {
    servidor.enviar(remitente.correo, crearCorreo('tres-2'));

    gestores[1].eliminar('tres-2');

    // Bruno: sale de Entrada y queda en Eliminados, recordando el origen
    expect(gestores[1].obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
    expect(gestores[1].obtenerBandeja(TipoBandeja.ELIMINADOS).map((c) => c.id)).toEqual(['tres-2']);
    expect(gestores[1].obtenerUbicacion('tres-2')).toBe(TipoBandeja.ELIMINADOS);

    // Ana y Carla lo siguen teniendo en Entrada y no tienen nada en Eliminados
    for (const gestor of [gestores[0], gestores[2]]) {
      expect(gestor.obtenerBandeja(TipoBandeja.ENTRADA).map((c) => c.id)).toEqual(['tres-2']);
      expect(gestor.obtenerBandeja(TipoBandeja.ELIMINADOS)).toHaveLength(0);
    }

    // El remitente lo sigue teniendo en Enviados
    expect(gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS).map((c) => c.id)).toEqual(['tres-2']);

    // Y Bruno puede restaurarlo a su Entrada
    gestores[1].restaurar('tres-2');
    expect(gestores[1].obtenerUbicacion('tres-2')).toBe(TipoBandeja.ENTRADA);
  });

  describe('3. Envio multiple y filtros sobre 100 correos', () => {
    // Indices multiplos de 5 -> asunto con "Examen" (20 correos)
    // Indices multiplos de 3 -> los envia un segundo remitente de gmail.com (34 correos)
    let otroRemitente: Contacto;

    beforeEach(() => {
      otroRemitente = new Contacto('Alumno', 'alumno@gmail.com');
      servidor.registrarUsuario(otroRemitente);

      for (let i = 0; i < 100; i++) {
        const deOtro = i % 3 === 0;
        const autor = deOtro ? otroRemitente : remitente;
        const correo = new Correo({
          id: `masivo-${i}`,
          asunto: i % 5 === 0 ? `Examen parcial ${i}` : `Comunicado ${i}`,
          cuerpo: `Mensaje numero ${i}.`,
          remitente: autor,
          destinatarios,
        });
        servidor.enviar(autor.correo, correo);
      }
    });

    it('los 100 correos llegan a la Entrada de cada destinatario y a los Enviados de cada remitente', () => {
      for (const gestor of gestores) {
        expect(gestor.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(100);
      }
      expect(gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(66);
      expect(servidor.obtenerGestor('alumno@gmail.com').obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(34);
    });

    it('los filtros registrados en el gestor devuelven los correos esperados', () => {
      const gestorAna = gestores[0];
      gestorAna.registrarFiltro(new Filtro('UCP', remitenteConDominio('ucp.edu.ar')));
      gestorAna.registrarFiltro(new Filtro('Examenes', asuntoContiene('Examen')));
      gestorAna.registrarFiltro(
        new Filtro('Examenes UCP', and(remitenteConDominio('ucp.edu.ar'), asuntoContiene('Examen')))
      );

      expect(gestorAna.aplicarFiltro('UCP', TipoBandeja.ENTRADA)).toHaveLength(66);
      expect(gestorAna.aplicarFiltro('Examenes', TipoBandeja.ENTRADA)).toHaveLength(20);

      // Examen y no multiplo de 3: 20 examenes - 7 multiplos de 15 = 13
      const examenesUcp = gestorAna.aplicarFiltro('Examenes UCP', TipoBandeja.ENTRADA);
      expect(examenesUcp).toHaveLength(13);
      expect(examenesUcp.every((c) => c.remitente.correo === 'profesor@ucp.edu.ar')).toBe(true);
      expect(examenesUcp.every((c) => c.asunto.startsWith('Examen'))).toBe(true);
    });

    it('la busqueda de texto libre encuentra los correos correctos', () => {
      const gestorAna = gestores[0];

      expect(gestorAna.buscar('examen')).toHaveLength(20);
      expect(gestorAna.buscar('alumno@gmail.com')).toHaveLength(34);
      expect(gestorAna.buscar('Mensaje numero 42.').map((c) => c.id)).toEqual(['masivo-42']);
      expect(gestorAna.buscar('no existe')).toHaveLength(0);
    });

    it('marcar como leidos en un usuario cambia sus filtros pero no los de otro', () => {
      const [gestorAna, gestorBruno] = gestores;
      gestorAna.registrarFiltro(new Filtro('No leidos', not(estaLeido)));
      gestorBruno.registrarFiltro(new Filtro('No leidos', not(estaLeido)));

      gestorAna
        .obtenerBandeja(TipoBandeja.ENTRADA)
        .slice(0, 10)
        .forEach((c) => c.marcarComoLeido());

      expect(gestorAna.aplicarFiltro('No leidos', TipoBandeja.ENTRADA)).toHaveLength(90);
      expect(gestorBruno.aplicarFiltro('No leidos', TipoBandeja.ENTRADA)).toHaveLength(100);
      expect(gestorAna.obtenerEstadisticas(TipoBandeja.ENTRADA).noLeidos).toBe(90);
    });
  });
});