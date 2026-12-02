/**
 * A sala multiplayer do app: no máximo uma por vez, viva enquanto o app estiver aberto
 * (independente da tela). No aparelho do host roda o `Host` e o servidor nativo; em
 * todos, um `Cliente`. As telas leem daqui; `tique` muda a cada novidade do cliente.
 */
import {
  Cliente, Host, PROTOCOLO, TEMPOS, aleatorioTexto, codificarConvite, ipDoWifi, parLocal,
  type Convite, type Perfil,
} from '@ja/multi';
import { JOGOS_MULTI } from '@ja/multi/jogos';
import { nativo } from '../plataforma.ts';
import { abrirServidor, type ServidorAberto } from './nativo.ts';
import { conectarWs } from './ws.ts';

/** Retrato do cliente para as telas: um objeto novo a cada novidade (o Svelte vê a troca). */
export interface VistaSala {
  situacao: Cliente['situacao'];
  membro: number | null;
  souHost: boolean;
  saguao: Cliente['saguao'];
  partida: Cliente['partida'];
  ultimaPartida: Cliente['ultimaPartida'];
  erro: Cliente['erro'];
  encerradaPor: string | null;
  ultimaRecusa: string | null;
}

class SalaApp {
  /** Muda a cada novidade da sala. */
  tique = $state(0);
  vista = $state.raw<VistaSala | null>(null);
  private _cliente: Cliente | null = null;
  private host: Host | null = null;
  private servidor: ServidorAberto | null = null;
  private desligar: (() => void) | null = null;
  /** Texto do QR (só existe no aparelho do host). */
  qr = $state<string | null>(null);
  convite: Convite | null = null;

  get cliente(): Cliente | null { void this.tique; return this._cliente; }
  get ativa(): boolean { const v = this.vista; return !!v && v.situacao !== 'encerrada' && v.situacao !== 'recusado'; }
  get souHost(): boolean { void this.tique; return !!this.host; }

  private ligar(c: Cliente) {
    this.desligar?.();
    this._cliente = c;
    this.desligar = c.ouvir(() => this.atualizar());
    this.atualizar();
  }

  private atualizar() {
    const c = this._cliente;
    this.vista = c ? {
      situacao: c.situacao, membro: c.membro, souHost: c.souHost, saguao: c.saguao, partida: c.partida,
      ultimaPartida: c.ultimaPartida, erro: c.erro, encerradaPor: c.encerradaPor, ultimaRecusa: c.ultimaRecusa,
    } : null;
    this.tique++;
  }

  /** Cria a sala na rede Wi-Fi atual. Devolve o motivo, se não deu. */
  async criarNestaRede(perfil: Perfil): Promise<string | null> {
    if (!nativo) return 'O multiplayer funciona no app Android.';
    await this.sair();
    const codigo = aleatorioTexto(10);
    const host = new Host({ codigo, jogos: JOGOS_MULTI });
    let servidor: ServidorAberto;
    try {
      servidor = await abrirServidor((c) => host.aceitar(c));
    } catch {
      host.fechar();
      return 'Não deu para abrir a sala neste aparelho. Feche e abra o app e tente de novo.';
    }
    const ip = ipDoWifi(servidor.enderecos);
    if (!ip) {
      host.fechar();
      await servidor.parar();
      return 'Este celular não está numa rede Wi-Fi. Conecte o Wi-Fi (todos na mesma rede) e tente de novo.';
    }
    this.host = host;
    this.servidor = servidor;
    this.convite = { protocolo: PROTOCOLO, codigo, ip, porta: servidor.porta };
    this.qr = codificarConvite(this.convite);
    const cliente = new Cliente({ codigo, perfil: $state.snapshot(perfil), jogos: JOGOS_MULTI, endereco: ip });
    const [a, b] = parLocal();
    host.aceitar(b, true);
    this.ligar(cliente);
    cliente.conectar(a);
    return null;
  }

  /** Entra na sala do convite lido no QR. Devolve o motivo, se não deu. */
  async entrar(perfil: Perfil, convite: Convite): Promise<string | null> {
    if (convite.protocolo !== PROTOCOLO) {
      return convite.protocolo > PROTOCOLO
        ? 'O app do host é mais novo. Atualize o app para entrar nesta sala.'
        : 'O app do host é mais antigo. Peça para ele atualizar o app.';
    }
    if (convite.rede) return 'Esta sala usa a rede criada pelo app do host, que ainda não está pronta nesta versão.';
    await this.sair();
    let canal;
    try {
      canal = await conectarWs(`ws://${convite.ip}:${convite.porta}`, TEMPOS.alcancarHost);
    } catch {
      return 'Não deu para alcançar o host. Confira se os dois estão no mesmo Wi-Fi. Em rede de visitante ou de faculdade, os aparelhos costumam não se enxergar: peça para o host usar "Criar rede".';
    }
    this.convite = convite;
    this.qr = codificarConvite(convite);
    const cliente = new Cliente({ codigo: convite.codigo, perfil: $state.snapshot(perfil), jogos: JOGOS_MULTI });
    this.ligar(cliente);
    cliente.conectar(canal);
    return null;
  }

  /** Sai da sala. No host, encerra a sala para todos. */
  async sair() {
    const c = this._cliente, host = this.host, servidor = this.servidor;
    this.host = null;
    this.servidor = null;
    this.qr = null;
    this.convite = null;
    if (c && c.situacao !== 'encerrada') c.sair();
    this.desligar?.();
    this.desligar = null;
    this._cliente = null;
    host?.fechar('O host encerrou a sala.');
    if (servidor) await servidor.parar().catch(() => {});
    this.atualizar();
  }
}

export const sala = new SalaApp();
