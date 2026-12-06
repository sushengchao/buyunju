package com.sugeladi.buyunju.config;

import com.sugeladi.buyunju.common.TokenInterceptor;
import com.sugeladi.buyunju.fortune.DailyFortuneController;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurationSupport;

@Configuration
public class InterceptorConfig extends WebMvcConfigurationSupport {

    @Autowired
    private TokenInterceptor tokenInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(tokenInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns(DailyFortuneController.PATH, DailyFortuneController.PATH + "/")
                .excludePathPatterns("/**/login")
                .excludePathPatterns("/**/logOut");
    }
}

