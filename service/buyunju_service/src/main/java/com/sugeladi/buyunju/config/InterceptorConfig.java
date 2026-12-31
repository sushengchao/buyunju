package com.sugeladi.buyunju.config;

import com.sugeladi.buyunju.auth.AuthController;
import com.sugeladi.buyunju.common.TokenInterceptor;
import com.sugeladi.buyunju.fortune.DailyFortuneController;
import com.sugeladi.buyunju.fortune.AssistantController;
import com.sugeladi.buyunju.fortune.ZodiacCompatibilityController;
import com.sugeladi.buyunju.fortune.weather.FortuneWeatherController;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurationSupport;

@Configuration
public class InterceptorConfig extends WebMvcConfigurationSupport {

    @Autowired
    private TokenInterceptor tokenInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(tokenInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns("/", "/assets/**", "/*.js", "/*.css", "/index.html", "/manifest.webmanifest")
                .excludePathPatterns(AssistantController.PATH, AssistantController.PATH + "/")
                .excludePathPatterns(AssistantController.YI_PATH)
                .excludePathPatterns(AuthController.LOGIN_PATH, AuthController.LOGIN_PATH + "/",
                        AuthController.CAPTCHA_PATH, AuthController.CAPTCHA_PATH + "/")
                .excludePathPatterns(DailyFortuneController.PATH, DailyFortuneController.PATH + "/")
                .excludePathPatterns(DailyFortuneController.COLUMNS_PATH, DailyFortuneController.COLUMNS_PATH + "/")
                .excludePathPatterns(DailyFortuneController.PERIOD_PATH, DailyFortuneController.PERIOD_PATH + "/")
                .excludePathPatterns(DailyFortuneController.CALENDAR_PATH, DailyFortuneController.CALENDAR_PATH + "/")
                .excludePathPatterns(DailyFortuneController.ZODIAC_PATH, DailyFortuneController.ZODIAC_PATH + "/")
                .excludePathPatterns(ZodiacCompatibilityController.PATH, ZodiacCompatibilityController.PATH + "/")
                .excludePathPatterns(FortuneWeatherController.CITY_PATH, FortuneWeatherController.CITY_PATH + "/",
                        FortuneWeatherController.WEATHER_PATH, FortuneWeatherController.WEATHER_PATH + "/")
                .excludePathPatterns("/**/login")
                .excludePathPatterns("/**/logOut");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/*.js", "/*.css", "/index.html", "/manifest.webmanifest").addResourceLocations("classpath:/web/");
        registry.addResourceHandler("/assets/**").addResourceLocations("classpath:/web/assets/");
    }
}

