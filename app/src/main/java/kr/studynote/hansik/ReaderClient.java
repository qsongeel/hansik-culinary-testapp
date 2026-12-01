package kr.studynote.hansik;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** All executable UI code is local. Only an explicitly selected public paper is read as text. */
public final class ReaderClient extends WebViewClient {
    static final String ASSET = "https://appassets.androidplatform.net/ui/";
    static final String PAPER = "https://appassets.androidplatform.net/paper/";
    static final String TITLE = "HansikNote/1.3 (personal exam reader)";
    private static WebResourceResponse text(String mime, InputStream stream) {
        return new WebResourceResponse(mime, "UTF-8", stream);
    }
    private static WebResourceResponse empty() {
        return text("text/plain", new ByteArrayInputStream(new byte[0]));
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String url = request.getUrl().toString();
        try {
            if (url.startsWith(ASSET)) {
                String name = url.substring(ASSET.length());
                if (!name.matches("(index\\.html|style\\.css|catalog\\.js|reader\\.js|app\\.js|core\\.js|study-cases\\.js|foundations\\.js|basics\\.js|staples\\.js|sides\\.js|vegetables\\.js|ranked\\.js)")) return empty();
                String mime = name.endsWith(".html") ? "text/html" : name.endsWith(".css") ? "text/css" : "application/javascript";
                return text(mime, view.getContext().getAssets().open(name));
            }
            if (url.startsWith(PAPER)) {
                String date = url.substring(PAPER.length());
                if (!date.matches("20(0[4-9]|1[0-6])-[01][0-9]-[0-3][0-9]")) return empty();
                URL source = new URL("https://www.cookpass.life/exams/".concat(date));
                HttpURLConnection conn = (HttpURLConnection) source.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(9000);
                conn.setReadTimeout(15000);
                conn.setRequestProperty("User-Agent", TITLE);
                conn.setRequestProperty("Accept", "text/html");
                if (conn.getResponseCode() != 200) { conn.disconnect(); return empty(); }
                return text("text/plain", conn.getInputStream());
            }
        } catch (Exception ignored) { /* The study screen offers retry, original link, and offline practice. */ }
        return empty();
    }
    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        String url = uri.toString();
        if (url.startsWith(ASSET + "index.html")) return false;
        if (request.isForMainFrame() && url.matches("https://(www\\.cookpass\\.life|www\\.comcbt\\.com|www\\.q-net\\.or\\.kr)/.*")) {
            try {
                Context context = view.getContext();
                context.startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) { }
        }
        return true;
    }
}
