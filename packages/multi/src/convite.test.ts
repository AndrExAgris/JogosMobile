import { describe, expect, it } from 'vitest';
import { codificarConvite, dadosDoAnuncio, ipDoWifi, lerAnuncio, lerConvite } from './convite.ts';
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

describe('sala anunciada na rede', () => {
  const convite = { protocolo: 1, codigo: 'abc123XYZ0', ip: '192.168.0.7', porta: 8765 };
  it('vai e volta com o apelido, e nunca leva a senha de uma rede', () => {
    const d = dadosDoAnuncio({ ...convite, rede: { nome: 'AndroidShare', senha: 'segredo' } }, 'Ana');
    expect(JSON.stringify(d)).not.toContain('segredo');
    expect(lerAnuncio(d)).toEqual({ convite, apelido: 'Ana' });
    expect(lerAnuncio({ ...d, a: '  ' })?.apelido).toBe('Alguém');
  });
  it('recusa anúncio torto', () => {
    const d = dadosDoAnuncio(convite, 'Ana');
    for (const ruim of [null, {}, { ...d, h: 'exemplo.com:80' }, { ...d, h: '192.168.0.999:80' }, { ...d, h: '192.168.0.7:99999' }, { ...d, v: 'x' }, { ...d, s: '<b>' }, { ...d, h: undefined }]) expect(lerAnuncio(ruim)).toBeNull();
  });
});
