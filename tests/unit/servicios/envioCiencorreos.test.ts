import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

// Contexto: un profesor envia 100 correos distintos a tres alumnos,
// usando siempre el mismo mecanismo de envio (servidor.enviar).
describe('ENVIO DE 100 CORREOS: un profesor envia 100 correos a tres alumnos', () => {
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

  it('los 100 correos llegan a la Entrada de cada alumno y a Enviados del profesor', () => {
    for (let i = 0; i < 100; i++) {
      const correo = new Correo({
        id: `masivo-${i}`,
        asunto: `Comunicado ${i}`,
        cuerpo: `Mensaje numero ${i}.`,
        remitente: profesor,
        destinatarios: alumnos,
      });
      servidor.enviar(profesor.correo, correo);
    }

    for (const gestor of gestoresAlumnos) {
      expect(gestor.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(100);
    }
    expect(gestorProfesor.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(100);
  });
});