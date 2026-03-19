# Laboratorio Guiado: Introduccion a Docker

Este laboratorio esta diseñado para estudiantes que recien empiezan con Docker.
Vas a aprender de forma practica: imagenes, contenedores, puertos, volumenes y Dockerfile.

## Informacion General

- Curso: Fundamentos de Redes Inalambricas
- Duracion sugerida: 2 horas
- Modalidad: practica guiada
- Nivel: basico

## Objetivos

Al finalizar, el estudiante podra:

1. Verificar instalacion y funcionamiento de Docker.
2. Ejecutar comandos basicos para administrar contenedores.
3. Publicar un servicio web local con Nginx.
4. Usar volumenes para persistir contenido.
5. Construir una imagen propia con Dockerfile.

## Requisitos Previos

1. Docker Desktop instalado y encendido.
2. Terminal disponible (PowerShell, CMD, Bash o Zsh).
3. Conexion a internet.

## Parte A: Verificacion Inicial

Ejecuta:

```bash
docker --version
docker info
```

Si ambos comandos responden sin error, puedes continuar.

## Parte B: Primer Contenedor

### Paso 1: Ejecutar hello-world

```bash
docker run hello-world
```

Resultado esperado:

- Docker descarga la imagen si no existe localmente.
- Se muestra el mensaje de bienvenida.

## Parte C: Comandos Basicos

### Paso 2: Ver imagenes

```bash
docker images
```

### Paso 3: Ver contenedores activos

```bash
docker ps
```

### Paso 4: Ver todos los contenedores

```bash
docker ps -a
```

### Paso 5: Descargar imagen de Nginx

```bash
docker pull nginx:alpine
```

## Parte D: Publicar una Web con Nginx

### Paso 6: Levantar contenedor en segundo plano

```bash
docker run -d --name web-nginx -p 8080:80 nginx:alpine
```

Explicacion:

- `-d`: en segundo plano.
- `--name web-nginx`: nombre del contenedor.
- `-p 8080:80`: puerto 8080 local hacia 80 interno del contenedor.

### Paso 7: Verificar ejecucion

```bash
docker ps
```

### Paso 8: Probar en navegador

Abre:

- <http://localhost:8080>

Debe aparecer la pagina por defecto de Nginx.

### Paso 9: Ver logs

```bash
docker logs web-nginx
```

### Paso 10: Entrar al contenedor

```bash
docker exec -it web-nginx sh
ls /usr/share/nginx/html
exit
```

## Parte E: Volumenes (Persistencia)

### Paso 11: Crear carpeta de practica

```bash
mkdir -p mi_sitio_docker
cd mi_sitio_docker
```

### Paso 12: Crear index.html

Crea un archivo `index.html` con este contenido:

```html
<!doctype html>
<html lang="es">
 <head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Laboratorio Docker</title>
 </head>
 <body>
  <h1>Hola Docker</h1>
  <p>Contenido servido con volumen local.</p>
  <p>Alumno: ESCRIBE_AQUI_TU_NOMBRE</p>
 </body>
</html>
```

### Paso 13: Montar volumen en Nginx

macOS/Linux:

```bash
docker run -d --name web-vol -p 8081:80 -v "$(pwd)":/usr/share/nginx/html:ro nginx:alpine
```

PowerShell:

```powershell
docker run -d --name web-vol -p 8081:80 -v "${PWD}:/usr/share/nginx/html:ro" nginx:alpine
```

### Paso 14: Verificar en navegador

Abre:

- <http://localhost:8081>

Debe mostrarse tu HTML personalizado.

## Parte F: Crear Tu Imagen con Dockerfile

En la carpeta `mi_sitio_docker`, crea un archivo `Dockerfile`:

```dockerfile
FROM nginx:alpine
COPY . /usr/share/nginx/html
EXPOSE 80
```

### Paso 15: Construir imagen

```bash
docker build -t sitio-estudiante:v1 .
```

### Paso 16: Ejecutar contenedor desde tu imagen

```bash
docker run -d --name web-propia -p 8082:80 sitio-estudiante:v1
```

### Paso 17: Verificar en navegador

Abre:

- <http://localhost:8082>

## Evidencias de Entrega

Cada estudiante debe entregar:

1. Captura de `docker --version`.
2. Captura de `docker ps` con contenedores activos.
3. Captura de navegador en `http://localhost:8081`.
4. Captura de navegador en `http://localhost:8082`.
5. Captura de `docker images` con `sitio-estudiante:v1`.
6. Sus archivos `index.html` y `Dockerfile`.

## Reto Opcional (Extra)

Elige uno:

1. Publicar imagen en Docker Hub.
2. Crear version `sitio-estudiante:v2` con mejora visual.
3. Documentar 5 comandos Docker aprendidos y para que sirven.

## Limpieza Final (Opcional)

```bash
docker stop web-nginx web-vol web-propia
docker rm web-nginx web-vol web-propia
docker image rm sitio-estudiante:v1
```

## Solucion de Problemas Rapida

- Si un puerto esta ocupado, cambia por 8090, 8091 o 8092.
- Si Docker no responde, verifica que Docker Desktop este iniciado.
- Si no carga la web, revisa `docker ps` y `docker logs NOMBRE_CONTENEDOR`.

## Cierre

Con este laboratorio ya dominas el flujo basico de Docker:

1. Descargar imagen.
2. Crear y ejecutar contenedor.
3. Publicar puertos.
4. Montar volumenes.
5. Construir imagen propia.

Esta base te prepara para CI/CD y despliegues en la nube.
