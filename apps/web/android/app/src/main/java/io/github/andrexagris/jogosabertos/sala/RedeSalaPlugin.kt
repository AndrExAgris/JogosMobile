package io.github.andrexagris.jogosabertos.sala

import android.Manifest
import android.content.Context
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.MacAddress
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSpecifier
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.RequiresApi
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.net.Inet4Address
import java.net.NetworkInterface

/**
 * Rede própria da sala ("Criar rede"). No host, um hotspot só do app (LocalOnlyHotspot),
 * com nome e senha aleatórios dados pelo Android. Nos outros, a conexão a essa rede pedida
 * com WifiNetworkSpecifier: o Android mostra "Conectar", a rede vale só para o app (que é
 * amarrado a ela) e o resto do celular continua nos dados móveis. Fechou, nada fica salvo.
 */
@CapacitorPlugin(
    name = "RedeSala",
    permissions = [
        Permission(alias = "redeProxima", strings = [Manifest.permission.NEARBY_WIFI_DEVICES]),
        Permission(alias = "localizacao", strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION]),
    ],
)
class RedeSalaPlugin : Plugin() {
    private var reserva: WifiManager.LocalOnlyHotspotReservation? = null
    private var callbackRede: ConnectivityManager.NetworkCallback? = null
    private val principal = Handler(Looper.getMainLooper())

    private val wifi get() = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    private val conectividade get() = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    private fun aliasPermissao() = if (Build.VERSION.SDK_INT >= 33) "redeProxima" else "localizacao"

    // ---------- host: hotspot do app ----------

    @PluginMethod
    fun criar(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 26) {
            call.reject("Criar rede precisa do Android 8 ou mais novo.", "versao")
            return
        }
        if (getPermissionState(aliasPermissao()) != PermissionState.GRANTED) {
            requestPermissionForAlias(aliasPermissao(), call, "depoisDaPermissao")
            return
        }
        if (Build.VERSION.SDK_INT >= 26) criarHotspot(call)
    }

    @PermissionCallback
    private fun depoisDaPermissao(call: PluginCall) {
        if (getPermissionState(aliasPermissao()) != PermissionState.GRANTED) {
            call.reject(
                if (Build.VERSION.SDK_INT >= 33) "Sem a permissão de dispositivos Wi-Fi próximos, o app não consegue criar a rede."
                else "Sem a permissão de localização, o Android não deixa o app criar a rede.",
                "permissao",
            )
            return
        }
        if (Build.VERSION.SDK_INT >= 26) criarHotspot(call)
    }

    @RequiresApi(26)
    private fun criarHotspot(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 33) {
            val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
            val ligada = if (Build.VERSION.SDK_INT >= 28) lm.isLocationEnabled else lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
            if (!ligada) {
                call.reject("Ligue a localização do celular: o Android exige isso para criar a rede.", "localizacao")
                return
            }
        }
        pararHotspot()
        val antes = enderecosIpv4().keys
        try {
            @Suppress("MissingPermission")
            wifi.startLocalOnlyHotspot(object : WifiManager.LocalOnlyHotspotCallback() {
                override fun onStarted(r: WifiManager.LocalOnlyHotspotReservation) {
                    reserva = r
                    var nome = ""
                    var senha = ""
                    var bssid: String? = null
                    if (Build.VERSION.SDK_INT >= 30) {
                        val c = r.softApConfiguration
                        nome = if (Build.VERSION.SDK_INT >= 33) c.wifiSsid?.toString()?.trim('"') ?: "" else @Suppress("DEPRECATION") (c.ssid ?: "")
                        senha = c.passphrase ?: ""
                        bssid = c.bssid?.toString()
                    } else {
                        @Suppress("DEPRECATION") val c = r.wifiConfiguration
                        @Suppress("DEPRECATION") run {
                            nome = c?.SSID?.trim('"') ?: ""
                            senha = c?.preSharedKey?.trim('"') ?: ""
                            bssid = c?.BSSID
                        }
                    }
                    // O IP da interface do hotspot aparece logo depois; espera até uns 3 s.
                    esperarIp(antes, 0) { ip ->
                        val res = JSObject().put("nome", nome).put("senha", senha)
                        if (bssid != null && bssid != "02:00:00:00:00:00") res.put("bssid", bssid)
                        if (ip != null) res.put("ip", ip)
                        call.resolve(res)
                    }
                }

                override fun onStopped() {
                    reserva = null
                    notifyListeners("redeCaiu", JSObject().put("motivo", "parou"))
                }

                override fun onFailed(reason: Int) {
                    reserva = null
                    val texto = when (reason) {
                        ERROR_INCOMPATIBLE_MODE -> "O roteador Wi-Fi (hotspot) do celular está ligado. Desligue e tente de novo."
                        ERROR_TETHERING_DISALLOWED -> "Este celular não permite criar a rede (bloqueado pelo sistema ou pela operadora)."
                        ERROR_NO_CHANNEL -> "Não achou um canal livre para a rede. Tente de novo."
                        else -> "Não deu para criar a rede. Tente de novo."
                    }
                    call.reject(texto, "falhou")
                }
            }, principal)
        } catch (e: SecurityException) {
            call.reject("O Android não deu permissão para criar a rede.", "permissao")
        } catch (e: IllegalStateException) {
            call.reject("Já existe uma rede do app ligada. Feche e abra o app e tente de novo.", "falhou")
        }
    }

    private fun esperarIp(antes: Set<String>, tentativa: Int, pronto: (String?) -> Unit) {
        val ip = ipDoHotspot(antes)
        if (ip != null || tentativa >= 15) { pronto(ip); return }
        principal.postDelayed({ esperarIp(antes, tentativa + 1, pronto) }, 200)
    }

    /** Interface nova (ou com nome de hotspot) que ganhou IPv4 depois de ligar a rede. */
    private fun ipDoHotspot(antes: Set<String>): String? {
        val agora = enderecosIpv4()
        val nomes = Regex("^(ap|swlan|softap|wlan[1-9])")
        return agora.entries.firstOrNull { nomes.containsMatchIn(it.key) }?.value
            ?: agora.entries.firstOrNull { it.key !in antes && !it.key.startsWith("rmnet") && !it.key.startsWith("ccmni") }?.value
    }

    private fun enderecosIpv4(): Map<String, String> {
        val m = LinkedHashMap<String, String>()
        try {
            for (ni in NetworkInterface.getNetworkInterfaces()) {
                if (!ni.isUp || ni.isLoopback) continue
                for (a in ni.inetAddresses) if (a is Inet4Address) { m[ni.name] = a.hostAddress ?: continue; break }
            }
        } catch (_: Exception) {}
        return m
    }

    @PluginMethod
    fun parar(call: PluginCall) {
        pararHotspot()
        call.resolve()
    }

    private fun pararHotspot() {
        if (Build.VERSION.SDK_INT >= 26) try { reserva?.close() } catch (_: Exception) {}
        reserva = null
    }

    // ---------- cliente: entrar na rede do host ----------

    @PluginMethod
    fun conectar(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("Entrar numa rede criada pelo app precisa do Android 10 ou mais novo.", "versao")
            return
        }
        val nome = call.getString("nome")
        val senha = call.getString("senha")
        if (nome.isNullOrEmpty() || senha.isNullOrEmpty()) {
            call.reject("O QR não tem os dados da rede.", "dados")
            return
        }
        desconectarRede()
        val esp = WifiNetworkSpecifier.Builder().setSsid(nome).setWpa2Passphrase(senha)
        call.getString("bssid")?.let { try { esp.setBssid(MacAddress.fromString(it)) } catch (_: Exception) {} }
        val pedido = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .setNetworkSpecifier(esp.build())
            .build()
        var respondeu = false
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                // Todo o app (inclusive o WebView) passa a usar esta rede.
                conectividade.bindProcessToNetwork(network)
                if (!respondeu) { respondeu = true; call.resolve() }
            }

            override fun onUnavailable() {
                if (!respondeu) { respondeu = true; call.reject("Não deu para entrar na rede da sala. Chegue mais perto do host e tente de novo.", "indisponivel") }
            }

            override fun onLost(network: Network) {
                conectividade.bindProcessToNetwork(null)
                notifyListeners("redePerdida", JSObject())
            }
        }
        callbackRede = cb
        try {
            conectividade.requestNetwork(pedido, cb, principal, 60_000)
        } catch (e: Exception) {
            callbackRede = null
            call.reject("Não deu para pedir a rede da sala.", "falhou")
        }
    }

    @PluginMethod
    fun desconectar(call: PluginCall) {
        desconectarRede()
        call.resolve()
    }

    private fun desconectarRede() {
        val cb = callbackRede ?: return
        callbackRede = null
        conectividade.bindProcessToNetwork(null)
        try { conectividade.unregisterNetworkCallback(cb) } catch (_: Exception) {}
    }

    override fun handleOnDestroy() {
        pararHotspot()
        desconectarRede()
        super.handleOnDestroy()
    }
}
