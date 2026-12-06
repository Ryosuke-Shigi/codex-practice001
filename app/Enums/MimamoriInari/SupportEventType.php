<?php

namespace App\Enums\MimamoriInari;

enum SupportEventType: string
{
    case BirthRegistration = 'birth_registration';
    case HealthInsurance = 'health_insurance';
    case ChildAllowance = 'child_allowance';
    case ChildMedicalSubsidy = 'child_medical_subsidy';
    case BabyVisit = 'baby_visit';
    case HealthCheck1m = 'health_check_1m';
    case HealthCheck3To6m = 'health_check_3_6m';
    case HealthCheck9To11m = 'health_check_9_11m';
    case HealthCheck18m = 'health_check_18m';
    case HealthCheck3y = 'health_check_3y';
    case HealthCheck5y = 'health_check_5y';
    case VaccinationFirst = 'vaccination_first';
    case VaccinationBcg = 'vaccination_bcg';
    case VaccinationMr1 = 'vaccination_mr1';
    case VaccinationVaricella = 'vaccination_varicella';
    case VaccinationJapaneseEncephalitis = 'vaccination_japanese_encephalitis';
    case VaccinationMr2 = 'vaccination_mr2';
    case PreparationWeaning = 'preparation_weaning';
    case PreparationToothbrushing = 'preparation_toothbrushing';
    case PreparationNursery = 'preparation_nursery';
    case PreparationKindergarten = 'preparation_kindergarten';
    case PreparationElementarySchool = 'preparation_elementary_school';
    case PreparationSchoolbag = 'preparation_schoolbag';
}
