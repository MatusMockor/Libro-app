package expo.modules.googlecredential

import android.app.Activity
import androidx.credentials.Credential
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class GoogleCredentialModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("GoogleCredential")

    AsyncFunction("getIdToken") Coroutine { serverClientId: String, nonce: String ->
      val activity = appContext.currentActivity ?: return@Coroutine failed("no_activity")
      return@Coroutine idTokenFor(activity, serverClientId, nonce)
    }
  }

  private suspend fun idTokenFor(activity: Activity, serverClientId: String, nonce: String): Map<String, String> {
    return try {
      val option = GetSignInWithGoogleOption.Builder(serverClientId).setNonce(nonce).build()
      val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
      val response = withContext(Dispatchers.Main) {
        CredentialManager.create(activity).getCredential(activity, request)
      }
      idTokenOf(response.credential)
    } catch (exception: GetCredentialCancellationException) {
      mapOf("status" to "cancelled")
    } catch (exception: NoCredentialException) {
      failed("no_credential")
    } catch (exception: GetCredentialException) {
      failed("credential_unavailable")
    } catch (exception: GoogleIdTokenParsingException) {
      failed("invalid_credential")
    } catch (exception: IllegalArgumentException) {
      failed("invalid_request")
    }
  }

  private fun idTokenOf(credential: Credential): Map<String, String> {
    if (credential !is CustomCredential) {
      return failed("unexpected_credential")
    }

    if (credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
      return failed("unexpected_credential")
    }

    val idToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
    return mapOf("status" to "ok", "idToken" to idToken)
  }

  private fun failed(code: String): Map<String, String> = mapOf("status" to "failed", "code" to code)
}
