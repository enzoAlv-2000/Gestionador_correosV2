import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

// Contexto: un profesor de la UCP envia el trabajo practico a tres alumnos.
describe('Prueba 1 - Envio: un profesor envia un correo a tres alumnos', () => {
  let servidor: ServidorCorreos;
  let profesor: Contacto;
  let gestorProfesor: GestorCorreos;
  let alumnos: Contacto[];
  let gestoresAlumnos: GestorCorreos[];

  beforeEach(() => {
    servidor = new ServidorCorreos();
    profesor = new Contacto('Profesor', 'profesor@ucp.edu.ar');
    gestorProfesor = servidor.registrarUsuario(profesor);
    alumnos = [
      new Contacto('Ana', 'ana@ucp.edu.ar'),
      new Contacto('Bruno', 'bruno@gmail.com'),
      new Contacto('Carla', 'carla@ucp.edu.ar'),
    ];
    gestoresAlumnos = alumnos.map((a) => servidor.registrarUsuario(a));
  });

  it('el correo llega a la Entrada de cada alumno y a Enviados del profesor', () => {
    const correo = new Correo({
      id: 'tres-1',
      asunto: 'Trabajo practico',
      cuerpo: 'Contenido del correo.',
      remitente: profesor,
      destinatarios: alumnos,
    });

    const resultado = servidor.enviar(profesor.correo, correo);

    expect(resultado.entregados).toEqual(['ana@ucp.edu.ar', 'bruno@gmail.com', 'carla@ucp.edu.ar']);
    expect(resultado.noRegistrados).toEqual([]);

    const enviados = gestorProfesor.obtenerBandeja(TipoBandeja.ENVIADOS);
    expect(enviados).toHaveLength(1);
    expect(enviados[0].id).toBe('tres-1');

    for (const gestor of gestoresAlumnos) {
      const entrada = gestor.obtenerBandeja(TipoBandeja.ENTRADA);
      expect(entrada).toHaveLength(1);
      expect(entrada[0].id).toBe('tres-1');
      expect(entrada[0].asunto).toBe('Trabajo practico');
      expect(entrada[0].remitente.correo).toBe('profesor@ucp.edu.ar');
      expect(entrada[0].leido).toBe(false);
      // Cada alumno tiene su propia copia, no el mismo objeto
      expect(entrada[0]).not.toBe(correo);
    }
  });
});