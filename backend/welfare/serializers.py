from rest_framework import serializers
from .models import Scheme, SubScheme, WorkerSchemeRecord


class SchemeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Scheme
        fields = [
            "id",
            "scheme_code",
            "scheme_desc",
            "scheme_type",
        ]

class SubSchemeSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubScheme
        fields = [
            "id",
            "scheme_code",
            "subscheme_code",
            "subscheme_desc",
            "amount",
            "rate",
            "relation_code",
        ]

class WorkerSchemeRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkerSchemeRecord
        fields = [
            "id",
            "scheme_code",
            "subscheme_code",
            "station",
            "alocode",
            "reg_year",
            "benefit_status",
            "applied_date",
            "approved_date",
            "distcode",
        ]