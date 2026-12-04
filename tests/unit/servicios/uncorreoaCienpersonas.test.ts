import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

// Contexto: una persona manda UN solo correo a 100 personas.
describe('Mandar 1 correo a 100 personas', () => {
  let servidor: ServidorCorreos;
  let remitente: Contacto;
  let gestorRemitente: GestorCorreos;
  let personas: Contacto[];
  let gestoresPersonas: GestorCorreos[];

  beforeEach(() => {
    servidor = new ServidorCorreos();
    remitente = new Contacto('Laura', 'laura@gmail.com');
    gestorRemitente = servidor.registrarUsuario(remitente);
    personas = Array.from(
      { length: 100 },
      (_, i) => new Contacto(`Persona ${i + 1}`, `persona${i + 1}@gmail.com`)
    );
    gestoresPersonas = personas.map((p) => servidor.registrarUsuario(p));
  });

  it('el correo llega a las 100 personas y queda en Enviados del remitente', () => {
    const correo = new Correo({
      id: 'inv-1',
      asunto: 'Invitacion',
      cuerpo: 'Los esperamos el sabado.',
      remitente,
      destinatarios: personas,
    });

    const resultado = servidor.enviar(remitente.correo, correo);

    expect(resultado.entregados).toHaveLength(100);
    for (const gestor of gestoresPersonas) {
      expect(gestor.obtenerBandeja(TipoBandeja.ENTRADA).map((c) => c.id)).toEqual(['inv-1']);
    }
    expect(gestorRemitente.obtenerBandeja(TipoBandeja.ENVIADOS).map((c) => c.id)).toEqual(['inv-1']);
  });
});