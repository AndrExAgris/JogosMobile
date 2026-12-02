package io.github.andrexagris.jogosabertos;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import io.github.andrexagris.jogosabertos.sala.ServidorSalaPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins próprios precisam ser registrados antes do onCreate da ponte.
        registerPlugin(ServidorSalaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
