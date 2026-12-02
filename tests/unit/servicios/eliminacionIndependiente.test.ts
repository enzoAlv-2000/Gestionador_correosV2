import { describe, expect, it } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

describe('Eliminación independiente por destinatario', () => {
  it('al eliminar una copia, conserva las de los otros destinatarios y la del remitente', () => {
    const servidor = new ServidorCorreos();
    const remitente = new Contacto('Remitente', 'remitente@ucp.edu.ar');
    const gestorRemitente = servidor.registrarUsuario(remitente);
    const destinatarios = [
      new Contacto('Ana', 'ana@ucp.edu.ar'),
      new Contacto('Bruno', 'bruno@ucp.edu.ar'),
      new Contacto('Carla', 'carla@ucp.edu.ar'),
    ];
    const gestores = destinatarios.map((destinatario) =>
      servidor.registrarUsuario(destinatario)
    );
    const correo = new Correo({
      id: 'envio-tres',
      asunto: 'Trabajo práctico',
      cuerpo: 'Les comparto el avance.',
      remitente,
      destinatarios,
    });

    servidor.enviar(remitente.correo, correo);
    gestores[1].eliminar(correo.id);

    expect(gestores[0].obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
    expect(gestores[1].obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
    expect(gestores[1].obtenerBandeja(TipoBandeja.ELIMINADOS)).toHaveLength(1);
    expect(gestores[2].obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
    expect(gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(1);

    const copiaAna = gestores[0].obtenerBandeja(TipoBandeja.ENTRADA)[0];
    const copiaCarla = gestores[2].obtenerBandeja(TipoBandeja.ENTRADA)[0];
    expect(copiaAna).not.toBe(copiaCarla);
    expect(copiaAna).not.toBe(correo);
    expect(copiaCarla).not.toBe(correo);
  });
});
