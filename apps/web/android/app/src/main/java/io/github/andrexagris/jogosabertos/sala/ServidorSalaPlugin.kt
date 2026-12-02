package io.github.andrexagris.jogosabertos.sala

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * Servidor WebSocket da sala multiplayer, no aparelho do host. Só transporta texto:
 * quem decide tudo é o host em TypeScript (pacote @ja/multi), que recebe os eventos
 * "conexao", "mensagem" e "fechada" e responde com enviar/fecharConexao.
 */
@CapacitorPlugin(name = "ServidorSala")
class ServidorSalaPlugin : Plugin() {
    private var servidor: Servidor? = null
    private val conexoes = ConcurrentHashMap<String, WebSocket>()
    private val proximo = AtomicInteger(1)

    private inner class Servidor(endereco: InetSocketAddress) : WebSocketServer(endereco) {
        val iniciou = CountDownLatch(1)
        @Volatile var falha: Exception? = null

        override fun onStart() {
            iniciou.countDown()
        }

        override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
            val id = "c" + proximo.getAndIncrement()
            conn.setAttachment(id)
            conexoes[id] = conn
            notifyListeners("conexao", JSObject().put("id", id).put("remoto", conn.remoteSocketAddress?.address?.hostAddress ?: ""))
        }

        override fun onMessage(conn: WebSocket, message: String) {
            val id = conn.getAttachment<String>() ?: return
            notifyListeners("mensagem", JSObject().put("id", id).put("texto", message))
        }

        override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) {
            val id = conn.getAttachment<String>() ?: return
            if (conexoes.remove(id) != null) notifyListeners("fechada", JSObject().put("id", id))
        }

        override fun onError(conn: WebSocket?, ex: Exception) {
            if (conn == null) {
                // Erro do próprio servidor (porta ocupada, rede): libera quem espera o início.
                falha = ex
                iniciou.countDown()
            }
        }
    }

    /** Sobe o servidor na primeira porta livre a partir de `porta` e devolve a porta e os endereços IPv4. */
    @PluginMethod
    fun iniciar(call: PluginCall) {
        val inicial = call.getInt("porta", PORTA_PADRAO) ?: PORTA_PADRAO
        Thread {
            pararServidor()
            for (porta in inicial until inicial + 10) {
                val s = Servidor(InetSocketAddress(porta))
                s.isReuseAddr = true
                s.connectionLostTimeout = 10
                s.start()
                val ok = s.iniciou.await(3, TimeUnit.SECONDS) && s.falha == null
                if (ok) {
                    servidor = s
                    call.resolve(JSObject().put("porta", porta).put("enderecos", listarEnderecos()))
                    return@Thread
                }
                try { s.stop(200) } catch (_: Exception) {}
            }
            call.reject("Não deu para abrir o servidor da sala (portas ocupadas).")
        }.start()
    }

    @PluginMethod
    fun enviar(call: PluginCall) {
        val id = call.getString("id")
        val texto = call.getString("texto")
        val conn = if (id != null) conexoes[id] else null
        if (conn != null && texto != null && conn.isOpen) {
            try { conn.send(texto) } catch (_: Exception) {}
        }
        call.resolve()
    }

    @PluginMethod
    fun fecharConexao(call: PluginCall) {
        call.getString("id")?.let { conexoes[it]?.close() }
        call.resolve()
    }

    @PluginMethod
    fun parar(call: PluginCall) {
        Thread {
            pararServidor()
            call.resolve()
        }.start()
    }

    @PluginMethod
    fun enderecos(call: PluginCall) {
        call.resolve(JSObject().put("enderecos", listarEnderecos()))
    }

    private fun pararServidor() {
        val s = servidor ?: return
        servidor = null
        try { s.stop(500) } catch (_: Exception) {}
        conexoes.clear()
    }

    /** IPv4 de cada interface ativa (wlan0 no Wi-Fi, ap0/swlan0 no hotspot), sem a de loopback. */
    private fun listarEnderecos(): JSArray {
        val lista = JSArray()
        try {
            for (ni in NetworkInterface.getNetworkInterfaces()) {
                if (!ni.isUp || ni.isLoopback) continue
                for (a in ni.inetAddresses) {
                    if (a is Inet4Address && !a.isLoopbackAddress) {
                        lista.put(JSObject().put("interface", ni.name).put("ip", a.hostAddress))
                    }
                }
            }
        } catch (_: Exception) {}
        return lista
    }

    override fun handleOnDestroy() {
        pararServidor()
        super.handleOnDestroy()
    }

    companion object {
        const val PORTA_PADRAO = 8765
    }
}
