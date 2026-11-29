package com.zip.backend.documents;

import com.google.auth.oauth2.GoogleCredentials;
import java.io.IOException;
import java.net.URI;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

@Component
public class DocumentAiClient {
    private final URI endpoint;
    private final RestClient rest;
    private GoogleCredentials credentials;

    @Autowired
    public DocumentAiClient(@Value("${zip.document-ai.project-id:}") String project,
                            @Value("${zip.document-ai.location:}") String location,
                            @Value("${zip.document-ai.processor-id:}") String processor) {
        this(project, location, processor, timedClient(), null);
    }

    DocumentAiClient(String project, String location, String processor, RestClient.Builder builder, GoogleCredentials credentials) {
        endpoint = project.matches("[a-z0-9-]+") && location.matches("[a-z][a-z0-9-]*") && processor.matches("[a-zA-Z0-9-]+")
            ? URI.create("https://%s-documentai.googleapis.com/v1/projects/%s/locations/%s/processors/%s:process"
                .formatted(location, project, location, processor)) : null;
        rest = builder.build();
        this.credentials = credentials;
    }

    private static RestClient.Builder timedClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout(30_000);
        return RestClient.builder().requestFactory(factory);
    }

    public boolean enabled() { return endpoint != null; }

    private synchronized GoogleCredentials credentials() throws IOException {
        if (credentials == null) {
            credentials = GoogleCredentials.getApplicationDefault().createScoped(List.of("https://www.googleapis.com/auth/cloud-platform"));
        }
        return credentials;
    }

    public String read(DocumentPhoto photo) throws IOException {
        var headers = credentials().getRequestMetadata(endpoint);
        var body = Map.of("rawDocument", Map.of("mimeType", photo.mime(),
            "content", Base64.getEncoder().encodeToString(photo.bytes())), "fieldMask", "text");
        var result = rest.post().uri(endpoint).headers(target -> headers.forEach(target::put))
            .body(body).retrieve().body(JsonNode.class);
        return result == null ? "" : result.path("document").path("text").asText("").strip();
    }
}
