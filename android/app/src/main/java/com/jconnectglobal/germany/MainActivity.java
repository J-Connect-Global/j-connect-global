package com.jconnectglobal.germany;

import android.content.Intent;
import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens only the existing HTTPS site. No embedded WebView or native reader data. */
public final class MainActivity extends LauncherActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The exported launcher can receive explicit external intents.
        // Never forward external URI, extras or clip data to the browser.
        setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
    }
}
