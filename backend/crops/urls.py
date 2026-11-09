from django.urls import path

from . import views


urlpatterns = [
    path("crops/", views.district_list, name="crops"),
    path("state-summary/", views.state_summary, name="state-summary"),
    path("diversity/", views.diversity, name="diversity"),
    path("production/", views.production, name="production"),
    path(
        "production-summary/",
        views.production_summary,
        name="production-summary",
    ),
]
