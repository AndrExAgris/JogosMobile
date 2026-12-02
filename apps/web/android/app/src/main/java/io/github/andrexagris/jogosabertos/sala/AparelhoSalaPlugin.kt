package io.github.andrexagris.jogosabertos.sala

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission

/** O que a sala precisa do aparelho: tela ligada, serviço do host e bateria sem otimização. */
@CapacitorPlugin(
    name = "AparelhoSala",
    permissions = [Permission(alias = "notificacoes", strings = [Manifest.permission.POST_NOTIFICATIONS])],
)
class AparelhoSalaPlugin : Plugin() {

    @PluginMethod
    fun telaLigada(call: PluginCall) {
        val ligada = call.getBoolean("ligada", false) ?: false
        activity.runOnUiThread {
            if (ligada) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            call.resolve()
        }
    }

    @PluginMethod
    fun servico(call: PluginCall) {
        val ligado = call.getBoolean("ligado", false) ?: false
        val intent = Intent(context, SalaServico::class.java)
        if (!ligado) {
            context.stopService(intent)
            call.resolve()
            return
        }
        // Sem a permissão de notificação (Android 13+), o serviço roda do mesmo jeito; só não aparece o aviso.
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notificacoes") != PermissionState.GRANTED) {
            requestPermissionForAlias("notificacoes", call, "depoisDaNotificacao")
            return
        }
        iniciarServico(call)
    }

    @com.getcapacitor.annotation.PermissionCallback
    private fun depoisDaNotificacao(call: PluginCall) = iniciarServico(call)

    private fun iniciarServico(call: PluginCall) {
        val intent = Intent(context, SalaServico::class.java).putExtra(SalaServico.EXTRA_TEXTO, call.getString("texto") ?: "Sala multiplayer aberta")
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Não deu para manter a sala ligada em segundo plano.")
        }
    }

    @PluginMethod
    fun bateria(call: PluginCall) {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        val ignorando = pm.isIgnoringBatteryOptimizations(context.packageName)
        call.resolve(JSObject().put("ignorando", ignorando))
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    fun pedirBateria(call: PluginCall) {
        try {
            activity.startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + context.packageName)))
        } catch (_: Exception) {
            try { activity.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (_: Exception) {}
        }
        call.resolve()
    }

    override fun handleOnDestroy() {
        context.stopService(Intent(context, SalaServico::class.java))
        super.handleOnDestroy()
    }
}
