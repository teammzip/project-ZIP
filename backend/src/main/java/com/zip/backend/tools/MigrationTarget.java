package com.zip.backend.tools;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.StandardEnvironment;

record MigrationTarget(String host, int port, String database) {
    private static final String JDBC_PREFIX = "jdbc:mysql://";
    private static final Set<String> ACCOUNT_OPTIONS = Set.of(
        "user", "password", "password1", "password2", "password3", "propertiestransform", "useconfigs");

    static String backendUrl() {
        return backendUrl(new StandardEnvironment());
    }

    static String backendUrl(ConfigurableEnvironment environment) {
        ConfigDataEnvironmentPostProcessor.applyTo(environment);
        return environment.getRequiredProperty("spring.datasource.url");
    }

    static MigrationTarget parse(String url, String setting) {
        var jdbc = jdbcUri(url, setting);
        var path = jdbc.getPath();
        if (jdbc.getHost() == null || jdbc.getPort() == 0 || jdbc.getPort() > 65_535
            || path == null || path.length() < 2 || path.indexOf('/', 1) >= 0
            || path.chars().anyMatch(Character::isISOControl) || jdbc.getRawFragment() != null) {
            throw invalidUrl(setting);
        }
        return new MigrationTarget(jdbc.getHost().toLowerCase(Locale.ROOT),
            jdbc.getPort() == -1 ? 3306 : jdbc.getPort(), path.substring(1));
    }

    String urlForMigration(String backendUrl, String migrationUrl) {
        if (migrationUrl != null && !migrationUrl.isBlank()
            && !equals(parse(migrationUrl, "ZIP_MIGRATION_DB_URL"))) {
            throw new IllegalArgumentException("ZIP_MIGRATION_DB_URL points to a different MySQL target. "
                + "Clear it in this session or configure it to match spring.datasource.url.");
        }

        var jdbc = jdbcUri(backendUrl, "spring.datasource.url");
        if (jdbc.getRawUserInfo() != null || hasAccountOptions(jdbc.getRawQuery())) {
            throw new IllegalArgumentException("The backend JDBC URL must not supply account options when reused. "
                + "Set ZIP_MIGRATION_DB_USER and ZIP_MIGRATION_DB_PASSWORD separately.");
        }
        return backendUrl;
    }

    void printComparison(String migrationUrl) {
        System.out.println("Backend target: " + this);
        if (migrationUrl == null || migrationUrl.isBlank()) {
            System.out.println("Flyway target: Unconfigured (ZIP_MIGRATION_DB_URL)");
            return;
        }
        var migration = parse(migrationUrl, "ZIP_MIGRATION_DB_URL");
        System.out.println("Flyway target: " + migration);
        System.out.println("Target comparison: " + (equals(migration) ? "Match" : "Mismatch"));
    }

    @Override
    public String toString() {
        return host + ":" + port + "/" + database;
    }

    private static boolean hasAccountOptions(String query) {
        if (query == null) return false;
        for (var option : query.split("&")) {
            var name = URLDecoder.decode(option.split("=", 2)[0], StandardCharsets.UTF_8);
            if (ACCOUNT_OPTIONS.contains(name.trim().toLowerCase(Locale.ROOT))) return true;
        }
        return false;
    }

    private static URI jdbcUri(String url, String setting) {
        if (!url.startsWith(JDBC_PREFIX)) throw invalidUrl(setting);
        try {
            return URI.create(url.substring("jdbc:".length()));
        } catch (IllegalArgumentException e) {
            throw invalidUrl(setting);
        }
    }

    private static IllegalArgumentException invalidUrl(String setting) {
        return new IllegalArgumentException(setting + " must be a single-host MySQL JDBC URL with a database name.");
    }
}
