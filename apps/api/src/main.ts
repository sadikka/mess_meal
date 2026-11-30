import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureNestApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureNestApp(app);

  const config = new DocumentBuilder()
    .setTitle('Smart Mess Management System API')
    .setDescription('Production REST API for Bangladesh Mess Operations')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`Smart Mess API running on http://localhost:${port}/api/v1`);
  console.log(`Swagger Docs available at http://localhost:${port}/docs`);
}
bootstrap();
