package id.my.ryntaxtools.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WaStickerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
