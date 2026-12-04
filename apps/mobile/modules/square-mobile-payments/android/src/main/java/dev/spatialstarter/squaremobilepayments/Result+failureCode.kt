package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.core.ErrorCode
import com.squareup.sdk.mobilepayments.core.Result

/** The SDK's error code name for a failed result, for promise rejections; null when the call succeeded. */
internal fun <S, C : ErrorCode> Result<S, C>.failureCode(): String? =
  if (this is Result.Failure) errorCode.name else null
