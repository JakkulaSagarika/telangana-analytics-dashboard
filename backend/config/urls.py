"""
URL configuration for health_dashboard project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/health/", include("health.urls")),
    path("api/rainfall/", include("rainfall.urls")),
    path("api/birthdeath/", include("birthdeath.urls")),
    path("api/agriculture/", include("agriculture.urls")),
    path("api/crop-dashboard/", include("crops.urls")),
    path("api/labour-welfare/", include("welfare.urls")),
    path("api/literacy/", include("literacy.urls")),
    path("api/education/", include("education.urls")),
    path("api/ev/", include("ev.urls")),
    # Backwards-compatible aliases retained for existing API consumers.
    path("api/", include("health.urls")),
    path("birthdeath-api/", include("birthdeath.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
