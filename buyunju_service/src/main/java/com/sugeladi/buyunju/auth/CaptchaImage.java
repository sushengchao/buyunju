package com.sugeladi.buyunju.auth;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.Base64;

final class CaptchaImage {
    private static final int WIDTH = 190;
    private static final int HEIGHT = 62;

    private CaptchaImage() {
    }

    static String render(String answer, SecureRandom random) {
        BufferedImage image = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            graphics.setColor(new Color(246, 248, 252));
            graphics.fillRect(0, 0, WIDTH, HEIGHT);
            graphics.setColor(new Color(145, 156, 179));
            for (int line = 0; line < 15; line++) {
                graphics.drawLine(random.nextInt(WIDTH), random.nextInt(HEIGHT), random.nextInt(WIDTH), random.nextInt(HEIGHT));
            }
            graphics.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 32));
            for (int i = 0; i < answer.length(); i++) {
                int x = 9 + i * 29;
                int y = 36 + random.nextInt(12);
                double angle = (random.nextDouble() - 0.5) * 0.5;
                graphics.setColor(new Color(20 + random.nextInt(65), 35 + random.nextInt(65), 65 + random.nextInt(65)));
                graphics.rotate(angle, x, y);
                graphics.drawString(answer.substring(i, i + 1), x, y);
                graphics.rotate(-angle, x, y);
            }
        } finally {
            graphics.dispose();
        }
        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", output);
            return Base64.getEncoder().encodeToString(output.toByteArray());
        } catch (IOException exception) {
            throw new IllegalStateException("无法生成验证码图片。", exception);
        }
    }
}
