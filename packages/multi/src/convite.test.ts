import { describe, expect, it } from 'vitest';
import { codificarConvite, ipDoWifi, lerConvite } from './convite.ts';
import { PROTOCOLO } from './mensagens.ts';

describe('convite do QR', () => {
  it('ida e volta, com e sem rede', () => {
    const a = { codigo: 'abc123', ip: '192.168.0.10', porta: 8765 };
    expect(lerConvite(codificarConvite(a))).toEqual({ ...a, protocolo: PROTOCOLO });
    const b = { ...a, rede: { nome: 'AndroidShare_1234', senha: 'x:y"z', bssid: '02:00:00:aa:bb:cc' } };
    expect(lerConvite(codificarConvite(b))).toEqual({ ...b, protocolo: PROTOCOLO });
  });
  it('recusa texto que não é convite', () => {
    expect(lerConvite('https://exemplo.com')).toBeNull();
    expect(lerConvite('MINIJOGOS:{quebrado')).toBeNull();
    expect(lerConvite('MINIJOGOS:{"v":1,"s":"a","h":"semporta"}')).toBeNull();
  });
  it('IP do Wi-Fi ignora dados móveis e hotspot', () => {
    expect(ipDoWifi([{ interface: 'rmnet_data0', ip: '10.1.2.3' }, { interface: 'swlan0', ip: '192.168.43.1' }, { interface: 'wlan0', ip: '192.168.0.7' }])).toBe('192.168.0.7');
    expect(ipDoWifi([{ interface: 'rmnet_data0', ip: '10.1.2.3' }])).toBeNull();
  });
});
