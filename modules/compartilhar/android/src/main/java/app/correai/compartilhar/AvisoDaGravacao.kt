package app.correai.compartilhar

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.service.notification.StatusBarNotification

/**
 * Troca só o texto do aviso fixo da gravação. Pelo expo-location, cada troca desligaria e religaria o GPS.
 * O aviso continua sendo o do serviço de localização: aqui nunca se cria um novo.
 */
object AvisoDaGravacao {
  private fun manager(context: Context) =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  /** O expo-location dá ao canal o nome "aplicativo:tarefa". */
  private fun find(context: Context, task: String): StatusBarNotification? =
    manager(context).activeNotifications.firstOrNull { it.notification.channelId?.endsWith(":$task") == true }

  /** Devolve false quando não há aviso: sem permissão, ou gravação parada. */
  fun update(context: Context, task: String, title: String, body: String): Boolean {
    val shown = find(context, task) ?: return false
    if (shown.notification.flags and Notification.FLAG_FOREGROUND_SERVICE == 0) return false
    val notice = Notification.Builder.recoverBuilder(context, shown.notification)
      .setContentTitle(title)
      .setContentText(body)
      .setOnlyAlertOnce(true)
      .build()
    manager(context).notify(shown.tag, shown.id, notice)
    return true
  }

  /** Uma troca que chegue junto com o fim da gravação poderia deixar o aviso para trás. */
  fun clear(context: Context, task: String) {
    find(context, task)?.let { manager(context).cancel(it.tag, it.id) }
  }
}
