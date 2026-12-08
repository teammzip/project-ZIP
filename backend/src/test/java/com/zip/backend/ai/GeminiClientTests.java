package com.zip.backend.ai;

import java.awt.Color;
import java.awt.Font;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.IdentityHashMap;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.json.JsonMapper;
import static org.junit.jupiter.api.Assertions.*;

class GeminiClientTests {
    @Test
    @EnabledIfEnvironmentVariable(named = "ZIP_LIVE_GEMINI_CHECK", matches = "true")
    void recognizesSyntheticIncomeWithoutMemberData() throws Exception {
        var client = new GeminiClient(System.getenv().getOrDefault("GEMINI_API_KEY", ""),
            System.getenv().getOrDefault("GEMINI_MODEL", "gemini-3.1-flash-lite"));
        assertTrue(client.enabled(), "Configure GEMINI_API_KEY before running the live check");
        var image = new BufferedImage(1200, 350, BufferedImage.TYPE_INT_RGB);
        var graphics = image.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, image.getWidth(), image.getHeight());
            graphics.setColor(Color.BLACK);
            graphics.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 44));
            graphics.drawString("SALARY PAYMENT RECEIPT - TEST SAMPLE", 25, 70);
            graphics.drawString("NET PAY RECEIVED: KRW 2,300,000", 25, 150);
            graphics.drawString("PAYMENT DATE: 2026-01-15", 25, 230);
        } finally { graphics.dispose(); }
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        String result;
        try { result = client.fixedIncomeDocument(bytes.toByteArray(), "image/png"); }
        catch (RuntimeException error) {
            // Exception messages and bodies may contain provider or request data.
            var types = new StringBuilder();
            var visited = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
            for (Throwable cause = error; cause != null && visited.add(cause); cause = cause.getCause()) {
                if (!types.isEmpty()) types.append(" -> ");
                types.append(cause.getClass().getSimpleName());
            }
            String status = error instanceof RestClientResponseException response
                ? " status=" + response.getStatusCode().value() : "";
            fail("Gemini live request failed: types=" + types + status);
            return;
        }
        var root = JsonMapper.builder().build().readTree(result);
        assertEquals("SALARY", root.path("kind").asString());
        assertEquals(2300000L, root.path("amount").asLong());
        assertEquals("2026-01-15", root.path("receivedDate").asString());
    }
}
