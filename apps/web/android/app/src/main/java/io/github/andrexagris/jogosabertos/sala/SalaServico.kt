package io.github.andrexagris.jogosabertos.sala

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import io.github.andrexagris.jogosabertos.MainActivity
import io.github.andrexagris.jogosabertos.R

/**
 * Serviço em primeiro plano enquanto este aparelho é host de uma sala: o Android não mata
 * o app (nem o servidor) quando ele vai para o fundo. Segura também o Wi-Fi e a CPU.
 */
class SalaServico : Service() {
    private var wifiLock: WifiManager.WifiLock? = null
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val texto = intent?.getStringExtra(EXTRA_TEXTO) ?: "Sala multiplayer aberta"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(NotificationChannel(CANAL, "Sala multiplayer", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Aparece enquanto este celular é o host de uma sala."
                setShowBadge(false)
            })
        }
        val abrir = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CANAL) else @Suppress("DEPRECATION") Notification.Builder(this)
        val n = builder
            .setSmallIcon(R.drawable.ic_stat_sala)
            .setContentTitle("Minijogos")
            .setContentText(texto)
            .setContentIntent(abrir)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        else startForeground(ID, n)
        segurar()
        return START_NOT_STICKY
    }

    private fun segurar() {
        if (wifiLock == null) {
            val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val modo = if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else @Suppress("DEPRECATION") WifiManager.WIFI_MODE_FULL_HIGH_PERF
            wifiLock = wm.createWifiLock(modo, "minijogos:sala").apply { setReferenceCounted(false); acquire() }
        }
        if (wakeLock == null) {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            // A sala solta a trava quando o host sai ou o app fecha; as 6 h são só uma rede de segurança.
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "minijogos:sala").apply { setReferenceCounted(false); acquire(6 * 60 * 60 * 1000L) }
        }
    }

    override fun onDestroy() {
        try { wifiLock?.release() } catch (_: Exception) {}
        try { wakeLock?.release() } catch (_: Exception) {}
        wifiLock = null
        wakeLock = null
        super.onDestroy()
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // App fechado pelos recentes: a sala acabou.
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    companion object {
        const val CANAL = "sala"
        const val ID = 4242
        const val EXTRA_TEXTO = "texto"
    }
}
