package com.zip.backend.documents;

import com.zip.backend.common.ApiException;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HexFormat;
import org.springframework.web.multipart.MultipartFile;

public record DocumentPhoto(byte[] bytes, String mime) {
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int REPORT_MAX_BYTES = 1_000_000;
    private static final byte[] PNG_SIGNATURE = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
    private static final byte[] PDF_SIGNATURE = {'%', 'P', 'D', 'F', '-'};

    public static DocumentPhoto read(MultipartFile file) throws IOException {
        return read(file, MAX_BYTES, "2MB", false);
    }

    public static DocumentPhoto readIncome(MultipartFile file) throws IOException {
        return read(file, MAX_BYTES, "2MB", true);
    }

    public static DocumentPhoto readReport(MultipartFile file) throws IOException {
        return read(file, REPORT_MAX_BYTES, "1MB", false);
    }

    private static DocumentPhoto read(MultipartFile file, int maxBytes, String sizeLabel, boolean allowPdf) throws IOException {
        String permitted = allowPdf ? "PDF·JPG·PNG 파일" : "JPG 또는 PNG 사진";
        if (file.isEmpty() || file.getSize() > maxBytes) throw invalid(sizeLabel, permitted);
        byte[] bytes = file.getBytes();
        String mime = file.getContentType();
        boolean jpeg = "image/jpeg".equals(mime) && bytes.length >= 3
            && (bytes[0] & 255) == 255 && (bytes[1] & 255) == 216 && (bytes[2] & 255) == 255;
        boolean png = "image/png".equals(mime) && bytes.length >= PNG_SIGNATURE.length
            && Arrays.equals(bytes, 0, PNG_SIGNATURE.length, PNG_SIGNATURE, 0, PNG_SIGNATURE.length);
        boolean pdf = allowPdf && "application/pdf".equals(mime) && bytes.length > PDF_SIGNATURE.length
            && Arrays.equals(bytes, 0, PDF_SIGNATURE.length, PDF_SIGNATURE, 0, PDF_SIGNATURE.length);
        if (!jpeg && !png && !pdf) throw invalid(sizeLabel, permitted);
        return new DocumentPhoto(bytes, mime);
    }

    public String sha256() {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    private static ApiException invalid(String sizeLabel, String permitted) {
        return new ApiException(400, sizeLabel + " 이하의 " + permitted + "을 올려 주세요.");
    }
}
