package io.github.andrexagris.jogosabertos.sala

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Salas abertas na mesma rede Wi-Fi (descoberta local do Android, NSD/mDNS, sem internet e sem permissão
 * nova). O host anuncia a sala com `anunciar`; quem vai entrar usa `procurar` e recebe os eventos "sala"
 * (os textos do anúncio, conferidos depois em TypeScript) e "sumiu" (o nome do serviço).
 */
@CapacitorPlugin(name = "AnuncioSala")
class AnuncioSalaPlugin : Plugin() {
    private var anuncio: NsdManager.RegistrationListener? = null
    private var busca: NsdManager.DiscoveryListener? = null

    /** O Android só resolve um serviço de cada vez: os outros esperam aqui. */
    private val fila = ArrayDeque<NsdServiceInfo>()
    private var resolvendo = false

    private val nsd get() = context.getSystemService(Context.NSD_SERVICE) as NsdManager

    @PluginMethod
    fun anunciar(call: PluginCall) {
        val porta = call.getInt("porta") ?: return call.reject("Falta a porta.")
        val dados = call.getObject("dados") ?: return call.reject("Faltam os dados.")
        synchronized(this) {
            calarAgora()
            val info = NsdServiceInfo().apply {
                serviceName = "Minijogos " + dados.optString("s")
                serviceType = TIPO
                port = porta
                for (chave in dados.keys()) setAttribute(chave, dados.optString(chave))
            }
            val ouvinte = object : NsdManager.RegistrationListener {
                override fun onServiceRegistered(i: NsdServiceInfo) {}
                override fun onServiceUnregistered(i: NsdServiceInfo) {}
                override fun onUnregistrationFailed(i: NsdServiceInfo, erro: Int) {}
                override fun onRegistrationFailed(i: NsdServiceInfo, erro: Int) {
                    synchronized(this@AnuncioSalaPlugin) { if (anuncio === this) anuncio = null }
                }
            }
            try {
                nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, ouvinte)
                anuncio = ouvinte
            } catch (_: Exception) {
                // Sem anúncio, o QR continua valendo.
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun calar(call: PluginCall) {
        synchronized(this) { calarAgora() }
        call.resolve()
    }

    @PluginMethod
    fun procurar(call: PluginCall) {
        synchronized(this) {
            pararAgora()
            val ouvinte = object : NsdManager.DiscoveryListener {
                override fun onDiscoveryStarted(tipo: String) {}
                override fun onDiscoveryStopped(tipo: String) {}
                override fun onStopDiscoveryFailed(tipo: String, erro: Int) {}
                override fun onStartDiscoveryFailed(tipo: String, erro: Int) {
                    synchronized(this@AnuncioSalaPlugin) { if (busca === this) busca = null }
                }

                override fun onServiceFound(info: NsdServiceInfo) {
                    synchronized(this@AnuncioSalaPlugin) {
                        if (busca !== this) return
                        fila.addLast(info)
                        resolverProximo()
                    }
                }

                override fun onServiceLost(info: NsdServiceInfo) {
                    synchronized(this@AnuncioSalaPlugin) {
                        if (busca !== this) return
                        fila.removeAll { it.serviceName == info.serviceName }
                    }
                    notifyListeners("sumiu", JSObject().put("nome", info.serviceName))
                }
            }
            try {
                nsd.discoverServices(TIPO, NsdManager.PROTOCOL_DNS_SD, ouvinte)
                busca = ouvinte
            } catch (_: Exception) {
                call.reject("Não deu para procurar salas nesta rede.")
                return
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun pararBusca(call: PluginCall) {
        synchronized(this) { pararAgora() }
        call.resolve()
    }

    /** Chamar com a trava. O IP vai nos textos do anúncio; resolver serve para lê-los. */
    @Suppress("DEPRECATION")
    private fun resolverProximo() {
        if (resolvendo) return
        val info = fila.removeFirstOrNull() ?: return
        resolvendo = true
        val seguir = {
            synchronized(this) {
                resolvendo = false
                resolverProximo()
            }
        }
        try {
            nsd.resolveService(info, object : NsdManager.ResolveListener {
                override fun onResolveFailed(i: NsdServiceInfo, erro: Int) = seguir()

                override fun onServiceResolved(i: NsdServiceInfo) {
                    val dados = JSObject()
                    for ((chave, valor) in i.attributes) if (valor != null) dados.put(chave, String(valor, Charsets.UTF_8))
                    if (busca != null) notifyListeners("sala", JSObject().put("nome", i.serviceName).put("dados", dados))
                    seguir()
                }
            })
        } catch (_: Exception) {
            seguir()
        }
    }

    private fun calarAgora() {
        anuncio?.let { try { nsd.unregisterService(it) } catch (_: Exception) {} }
        anuncio = null
    }

    private fun pararAgora() {
        busca?.let { try { nsd.stopServiceDiscovery(it) } catch (_: Exception) {} }
        busca = null
        fila.clear()
    }

    override fun handleOnDestroy() {
        synchronized(this) {
            calarAgora()
            pararAgora()
        }
        super.handleOnDestroy()
    }

    private companion object {
        const val TIPO = "_minijogos._tcp"
    }
}
