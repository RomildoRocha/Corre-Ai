package app.correai.compartilhar

import android.content.ClipData
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException

/** O expo-sharing não envia texto junto da imagem, e salvar na galeria por ele pediria acesso às fotos. */
class CompartilharModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CorreAiCompartilhar")

    /** O expo-audio toca mesmo com o celular no silencioso. */
    Function("ringer") {
      when ((context.getSystemService(Context.AUDIO_SERVICE) as AudioManager).ringerMode) {
        AudioManager.RINGER_MODE_SILENT -> "silent"
        AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
        else -> "normal"
      }
    }

    // O aviso é um detalhe: nenhum erro nele pode chegar à gravação.
    AsyncFunction("updateNotice") { task: String, title: String, body: String ->
      try {
        AvisoDaGravacao.update(context, task, title, body)
      } catch (e: RuntimeException) {
        false
      }
    }

    AsyncFunction("clearNotice") { task: String ->
      try {
        AvisoDaGravacao.clear(context, task)
      } catch (e: RuntimeException) {
        // O serviço já tirou o aviso.
      }
    }

    AsyncFunction("shareImage") { url: String, text: String? ->
      // O provedor de arquivos vem do expo-sharing.
      val uri = FileProvider.getUriForFile(context, context.packageName + ".SharingFileProvider", fileAt(url))
      val send = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, uri)
        if (text != null) putExtra(Intent.EXTRA_TEXT, text)
        clipData = ClipData.newRawUri(null, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      appContext.throwingActivity.startActivity(Intent.createChooser(send, "Compartilhar corrida"))
    }

    /** Devolve false nos celulares em que isso exigiria permissão, antes do Android 10. */
    AsyncFunction("saveImage") { url: String, name: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        return@AsyncFunction false
      }
      val values = ContentValues().apply {
        put(MediaStore.Images.Media.DISPLAY_NAME, name)
        put(MediaStore.Images.Media.MIME_TYPE, "image/png")
        put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Corre Aí")
        put(MediaStore.Images.Media.IS_PENDING, 1)
      }
      val resolver = context.contentResolver
      val item = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
        ?: throw IOException("Galeria indisponível")
      try {
        val output = resolver.openOutputStream(item) ?: throw IOException("Galeria indisponível")
        output.use { out -> fileAt(url).inputStream().use { it.copyTo(out) } }
        resolver.update(item, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
      } catch (e: Exception) {
        resolver.delete(item, null, null)
        throw e
      }
      return@AsyncFunction true
    }
  }

  private fun fileAt(url: String) = File(Uri.parse(url).path ?: throw IOException("Arquivo sem caminho"))
}
