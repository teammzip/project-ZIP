package com.zip.backend.documents;

import com.zip.backend.common.ApiException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Locale;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class AzureOcrClientTests {
    private static final String ENDPOINT = "https://zip-test.cognitiveservices.azure.com";
    private static final String ANALYZE =
        ENDPOINT + "/documentintelligence/documentModels/prebuilt-read:analyze?api-version=2024-11-30";
    private static final String RESULT =
        ENDPOINT + "/documentintelligence/documentModels/prebuilt-read/analyzeResults/1?api-version=2024-11-30";
    private static final DocumentPhoto PHOTO = new DocumentPhoto(new byte[]{65, 66, 67}, "image/png");
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final AzureOcrClient client = new AzureOcrClient(ENDPOINT + "/", "test-ocr-key", builder, Duration.ZERO);

    private void expectSubmit(String operationLocation) {
        var headers = new HttpHeaders();
        headers.add("Operation-Location", operationLocation);
        server.expect(requestTo(ANALYZE)).andExpect(method(HttpMethod.POST))
            .andExpect(header("Ocp-Apim-Subscription-Key", "test-ocr-key"))
            .andExpect(content().contentType(MediaType.IMAGE_PNG)).andExpect(content().bytes(PHOTO.bytes()))
            .andRespond(withStatus(HttpStatus.ACCEPTED).headers(headers));
    }

    private void expectResult(String json) {
        server.expect(requestTo(RESULT)).andExpect(method(HttpMethod.GET))
            .andExpect(header("Ocp-Apim-Subscription-Key", "test-ocr-key"))
            .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    private void assertFails() {
        var error = assertThrows(ApiException.class, () -> client.read(PHOTO));
        assertEquals(502, error.status());
        assertEquals("OCR_FAILED", error.code());
        server.verify();
    }

    @Test void waitsForTheAnalysisAndPreservesTextLines() {
        expectSubmit(RESULT);
        expectResult("{\"status\":\"running\"}");
        server.expect(requestTo(RESULT)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        // content는 문단 안의 줄을 공백으로 잇는다. 인쇄된 줄은 pages[].lines에 남는다.
        expectResult("{\"status\":\"succeeded\",\"analyzeResult\":{\"content\":\"신고인 가상 가스 48,570원\","
            + "\"pages\":[{\"lines\":[{\"content\":\"신고인 가상\"},{\"content\":\"가스 48,570원\"}]}]}}");
        assertEquals("신고인 가상\n가스 48,570원", client.read(PHOTO));
        server.verify();
    }

    @Test void returnsEmptyTextWhenNothingIsRecognized() {
        expectSubmit(RESULT);
        expectResult("{\"status\":\"succeeded\",\"analyzeResult\":{\"content\":\"\",\"pages\":[{\"lines\":[]}]}}");
        assertEquals("", client.read(PHOTO));
        server.verify();
    }

    @Test void rejectsAFailedAnalysis() {
        expectSubmit(RESULT);
        expectResult("{\"status\":\"failed\",\"error\":{\"message\":\"provider diagnostics\"}}");
        assertFails();
    }

    @Test void rejectsASucceededResultWithoutPages() {
        expectSubmit(RESULT);
        expectResult("{\"status\":\"succeeded\"}");
        assertFails();
    }

    @Test void neverSendsTheKeyToAnotherHost() {
        expectSubmit("https://zip-test.cognitiveservices.azure.com.example.test/result");
        assertFails();
    }

    @Test void givesUpWhenTheAnalysisNeverFinishes() {
        expectSubmit(RESULT);
        for (int poll = 0; poll < 15; poll++) expectResult("{\"status\":\"running\"}");
        assertFails();
    }

    @Test void exposesProviderRateLimitWithoutProviderErrorDetails() {
        server.expect(requestTo(ANALYZE)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).body("provider diagnostics"));
        var error = assertThrows(ApiException.class, () -> client.read(PHOTO));
        assertEquals(429, error.status());
        assertEquals("OCR_LIMIT", error.code());
        assertFalse(error.getMessage().contains("provider diagnostics"));
        server.verify();
    }

    @Test void isDisabledWithoutAnHttpsEndpointAndKey() {
        assertTrue(client.enabled());
        assertFalse(new AzureOcrClient("", "key", builder, Duration.ZERO).enabled());
        assertFalse(new AzureOcrClient("http://insecure.example.test", "key", builder, Duration.ZERO).enabled());
        assertFalse(new AzureOcrClient(ENDPOINT, " ", builder, Duration.ZERO).enabled());
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "ZIP_LIVE_OCR_IMAGE", matches = ".+")
    void readsAPhotoFromAzure() throws Exception {
        var client = new AzureOcrClient(System.getenv().getOrDefault("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", ""),
            System.getenv().getOrDefault("AZURE_DOCUMENT_INTELLIGENCE_KEY", ""));
        assertTrue(client.enabled(), "Configure the Azure endpoint and key before running the live check");
        String expected = System.getenv("ZIP_LIVE_OCR_EXPECTED");
        assertFalse(expected == null || expected.isBlank(), "Set ZIP_LIVE_OCR_EXPECTED to a phrase from the sample");
        var path = Path.of(System.getenv("ZIP_LIVE_OCR_IMAGE"));
        String name = path.getFileName().toString();
        String mime = name.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
        try (var bytes = Files.newInputStream(path)) {
            var photo = DocumentPhoto.readReport(new MockMultipartFile("photo", name, mime, bytes));
            String text = client.read(photo);
            System.out.println("[live OCR]\n" + text);
            assertTrue(text.contains(expected), "The expected phrase was absent from the OCR response");
        }
    }
}
