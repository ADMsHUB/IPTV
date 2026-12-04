package com.example.data

import android.content.Context
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore

private const val TAG = "FirebaseConfigHelper"
private const val FIRESTORE_DATABASE_ID_RES = "firestore_database_id"

fun resolveFirestoreInstance(context: Context): FirebaseFirestore? {
    val appContext = context.applicationContext
    if (FirebaseApp.getApps(appContext).isEmpty()) {
        return null
    }
    val resId = appContext.resources.getIdentifier(
        FIRESTORE_DATABASE_ID_RES,
        "string",
        appContext.packageName
    )
    if (resId == 0) {
        Log.w(TAG, "$FIRESTORE_DATABASE_ID_RES string resource not found; Firestore disabled in this build.")
        return null
    }
    val databaseId = appContext.getString(resId).trim()
    if (databaseId.isEmpty()) {
        Log.w(TAG, "$FIRESTORE_DATABASE_ID_RES string resource is blank; Firestore disabled in this build.")
        return null
    }
    return runCatching {
        FirebaseFirestore.getInstance(databaseId)
    }.onFailure { error ->
        Log.e(TAG, "Failed to initialize FirebaseFirestore instance", error)
    }.getOrNull()
}
