<?php

namespace App\Enums\MimamoriInari;

enum ArtworkKey: string
{
    case Oshichiya = 'oshichiya';
    case Omiyamairi = 'omiyamairi';
    case Okuizome = 'okuizome';
    case HalfBirthday = 'half_birthday';
    case FirstBirthday = 'first_birthday';
    case Birthday = 'birthday';
    case NewYear = 'new_year';
    case Setsubun = 'setsubun';
    case Hinamatsuri = 'hinamatsuri';
    case ChildrensDay = 'childrens_day';
    case Tanabata = 'tanabata';
    case Tsukimi = 'tsukimi';
    case Halloween = 'halloween';
    case Shichigosan = 'shichigosan';
    case Christmas = 'christmas';
    case Procedure = 'procedure';
    case HealthCheck = 'health_check';
    case Vaccination = 'vaccination';
    case Weaning = 'weaning';
    case Toothbrushing = 'toothbrushing';
    case Nursery = 'nursery';
    case Kindergarten = 'kindergarten';
    case ElementarySchool = 'elementary_school';
    case Schoolbag = 'schoolbag';
}
