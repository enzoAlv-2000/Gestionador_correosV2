import { describe, expect, it } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

describe('Envío masivo de correos', () => {
  it('entrega un correo a 100 destinatarios registrados', () => {
    const servidor = new ServidorCorreos();
    const remitente = new Contacto('Remitente', 'remitente@ucp.edu.ar');
    const gestorRemitente = servidor.registrarUsuario(remitente);
    const destinatarios = Array.from(
      { length: 100 },
      (_, indice) => new Contacto(`Persona ${indice + 1}`, `persona${indice + 1}@ucp.edu.ar`)
    );
    const gestores = destinatarios.map((destinatario) =>
      servidor.registrarUsuario(destinatario)
    );
    const correo = new Correo({
      id: 'envio-100',
      asunto: 'Aviso para todo el curso',
      cuerpo: 'Información importante para todas las personas.',
      remitente,
      destinatarios,
    });

    const resultado = servidor.enviar(remitente.correo, correo);

    expect(resultado.entregados).toHaveLength(100);
    expect(resultado.noRegistrados).toHaveLength(0);
    expect(gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS)).toEqual([correo]);
    for (const gestor of gestores) {
      const entrada = gestor.obtenerBandeja(TipoBandeja.ENTRADA);
      expect(entrada).toHaveLength(1);
      expect(entrada[0].id).toBe(correo.id);
      expect(entrada[0]).not.toBe(correo);
    }
  });
});
