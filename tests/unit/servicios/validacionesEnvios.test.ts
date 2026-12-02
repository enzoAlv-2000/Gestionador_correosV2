import { describe, expect, it, beforeEach } from 'vitest';
import { Contacto } from '../../../src/domain/models/Contacto';
import { Correo } from '../../../src/domain/models/Correo';
import { Borrador } from '../../../src/domain/models/Borrador';
import { TipoBandeja } from '../../../src/domain/bandejas/Bandeja';
import { GestorCorreos } from '../../../src/servicios/GestorCorreos';
import { ServidorCorreos } from '../../../src/servicios/ServidorCorreos';

describe('ServidorCorreos - validaciones de envio', () => {
  let servidor: ServidorCorreos;
  let ana: Contacto;
  let bruno: Contacto;
  let carla: Contacto;
  let gestorAna: GestorCorreos;
  let gestorBruno: GestorCorreos;
  let gestorCarla: GestorCorreos;

  beforeEach(() => {
    servidor = new ServidorCorreos();
    ana = new Contacto('Ana', 'ana@ucp.edu.ar');
    bruno = new Contacto('Bruno', 'bruno@ucp.edu.ar');
    carla = new Contacto('Carla', 'carla@ucp.edu.ar');
    gestorAna = servidor.registrarUsuario(ana);
    gestorBruno = servidor.registrarUsuario(bruno);
    gestorCarla = servidor.registrarUsuario(carla);
  });

  const correo = (id: string, remitente: Contacto, destinatarios: Contacto[]) =>
    new Correo({ id, asunto: 'Hola', cuerpo: 'Cuerpo', remitente, destinatarios });

  it('rechaza un correo cuyo remitente no es el usuario que lo envia', () => {
    expect(() => servidor.enviar(ana.correo, correo('falso', bruno, [carla]))).toThrow(
      'no coincide'
    );
    expect(gestorAna.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(0);
    expect(gestorCarla.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
  });

  it('un destinatario repetido recibe una sola copia', () => {
    const resultado = servidor.enviar(ana.correo, correo('rep', ana, [bruno, bruno, carla]));

    expect(resultado.entregados).toEqual(['bruno@ucp.edu.ar', 'carla@ucp.edu.ar']);
    expect(gestorBruno.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
    expect(gestorCarla.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
  });

  it('si el remitente se incluye como destinatario, se entrega a los demas y el queda solo con Enviados', () => {
    const resultado = servidor.enviar(ana.correo, correo('yo', ana, [ana, bruno]));

    expect(resultado.entregados).toEqual(['bruno@ucp.edu.ar']);
    expect(gestorAna.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(1);
    expect(gestorAna.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
    expect(gestorBruno.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
  });

  it('si un destinatario ya tiene ese ID, no entrega nada a nadie (todo o nada)', () => {
    servidor.enviar(bruno.correo, correo('mismo-id', bruno, [carla]));

    expect(() => servidor.enviar(ana.correo, correo('mismo-id', ana, [bruno, carla]))).toThrow(
      'ya tiene un correo'
    );
    expect(gestorAna.obtenerBandeja(TipoBandeja.ENVIADOS)).toHaveLength(0);
    expect(gestorCarla.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(1);
  });

  it('un borrador con remitente ajeno no se envia y sigue en Borradores', () => {
    gestorAna.guardarBorrador(
      new Borrador({ id: 'b1', asunto: 'Hola', remitente: bruno, destinatarios: [carla] })
    );

    expect(() => servidor.enviarBorrador(ana.correo, 'b1')).toThrow('no coincide');
    expect(gestorAna.obtenerUbicacion('b1')).toBe(TipoBandeja.BORRADORES);
    expect(gestorCarla.obtenerBandeja(TipoBandeja.ENTRADA)).toHaveLength(0);
  });

  it('enviar un borrador inexistente lanza error', () => {
    expect(() => servidor.enviarBorrador(ana.correo, 'no-existe')).toThrow('No se encontro el borrador');
  });
});