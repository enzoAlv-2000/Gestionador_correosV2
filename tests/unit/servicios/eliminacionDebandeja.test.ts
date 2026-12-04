import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

// Contexto: un profesor envia un aviso a tres alumnos y uno de ellos lo borra de su bandeja.
describe('Prueba 2 - Eliminacion: un alumno borra un correo recibido', () => {
  let servidor: ServidorCorreos;
  let profesor: Contacto;
  let gestorProfesor: GestorCorreos;
  let gestoresAlumnos: GestorCorreos[];

  beforeEach(() => {
    servidor = new ServidorCorreos();
    profesor = new Contacto('Profesor', 'profesor@ucp.edu.ar');
    gestorProfesor = servidor.registrarUsuario(profesor);
    const alumnos = [
      new Contacto('Ana', 'ana@ucp.edu.ar'),
      new Contacto('Bruno', 'bruno@gmail.com'),
      new Contacto('Carla', 'carla@ucp.edu.ar'),
    ];
    gestoresAlumnos = alumnos.map((a) => servidor.registrarUsuario(a));
    servidor.enviar(
      profesor.correo,
      new Correo({
        id: 'tres-2',
        asunto: 'Aviso',
        cuerpo: 'Contenido del correo.',
        remitente: profesor,
        destinatarios: alumnos,
      })
    );
  });

  it('borrar la copia de un alumno la pasa a sus Eliminados sin afectar a los demas', () => {
    const [ana, bruno, carla] = gestoresAlumnos;

    bruno.eliminar('tres-2');

    // Bruno: sale de Entrada y queda en Eliminados, recordando el origen
    expect(bruno.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
    expect(bruno.obtenerBandeja(TipoBandeja.ELIMINADOS).map((c) => c.id)).toEqual(['tres-2']);
    expect(bruno.obtenerUbicacion('tres-2')).toBe(TipoBandeja.ELIMINADOS);

    // Ana y Carla lo siguen teniendo en Entrada y no tienen nada en Eliminados
    for (const gestor of [ana, carla]) {
      expect(gestor.obtenerBandeja(TipoBandeja.ENTRADA).map((c) => c.id)).toEqual(['tres-2']);
      expect(gestor.obtenerBandeja(TipoBandeja.ELIMINADOS)).toHaveLength(0);
    }

    // El profesor lo sigue teniendo en Enviados
    expect(gestorProfesor.obtenerBandeja(TipoBandeja.ENVIADOS).map((c) => c.id)).toEqual(['tres-2']);
  });

  it('el alumno puede restaurar el correo eliminado a su Entrada', () => {
    const bruno = gestoresAlumnos[1];

    bruno.eliminar('tres-2');
    bruno.restaurar('tres-2');

    expect(bruno.obtenerUbicacion('tres-2')).toBe(TipoBandeja.ENTRADA);
    expect(bruno.obtenerBandeja(TipoBandeja.ELIMINADOS)).toHaveLength(0);
  });
});