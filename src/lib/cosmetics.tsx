import React, {useEffect, useId, useState} from 'react';
import {AccentPresetId} from '../types';
import {LEVEL_50_CATALOG, LEVEL_STAGES} from './gamification';
import {
  CARD_SUBCATEGORY_META,
  PRESTIGE_THEME_CATALOG,
  RARITY_META,
  type CardThemeCategory,
  type CosmeticCategory,
  type CosmeticItem,
  type CosmeticRarity,
} from './cosmeticsMeta';
export {
  APP_ICON_KEY_BY_ID,
  CARD_SUBCATEGORY_META,
  PRESTIGE_THEME_CATALOG,
  RARITY_META,
  getAppIconKeyById,
  type CardThemeCategory,
  type CosmeticCategory,
  type CosmeticItem,
  type CosmeticRarity,
} from './cosmeticsMeta';
import missileKowsarImg from '../assets/images/missile_kowsar_cruise_1796386904732.webp';
import shahidAbbasBabaeiImg from '../assets/images/shahid_abbas_babaei_ref_1796387762359.webp';
import shahidMehdiZeinoddinImg from '../assets/images/shahid_mehdi_zeinoddin_ref_1796387762033.webp';
import shahidTehraniMoghaddamImg from '../assets/images/shahid_hasan_tehrani_moghaddam_1796390450190.webp';
import shahidBaqirSadrImg from '../assets/images/shahid_mohammad_baqir_sadr_1796390441073.webp';
import shahidAbbasMousaviImg from '../assets/images/shahid_abbas_mousavi_1796390740715.webp';
import shahidHosseinKharraziImg from '../assets/images/shahid_hossein_kharrazi_1796391189352.webp';
import shahidMohammadBoroujerdiImg from '../assets/images/shahid_mohammad_boroujerdi_1796391153963.webp';
import shahidMousaviEpicImg from '../assets/images/shahid_mousavi_epic_1796391157240.webp';
import shahidLarijaniEpicImg from '../assets/images/shahid_larijani_epic_1796391155983.webp';
import shahidMohammadJahanaraImg from '../assets/images/shahid_mohammad_jahanara_1796391650854.webp';
import shahidAliAkbarShiroudiImg from '../assets/images/shahid_aliakbar_shiroudi_1796391653041.webp';
import shahidMohsenFakhrizadehImg from '../assets/images/shahid_mohsen_fakhrizadeh_1796391654634.webp';
import shahidSayyadShiraziRareImg from '../assets/images/sayyad_shirazi_rare_1796394426706.webp';
import shahidHasanBagheriRareImg from '../assets/images/hasan_bagheri_rare_1796394423135.webp';
import shahidAhmadiRoshanRareImg from '../assets/images/ahmadi_roshan_rare_1796394426388.webp';
import shahidHosseinSalamiRareImg from '../assets/images/hossein_salami_rare_1796394432288.webp';
import shahidMohammadBagheriRareImg from '../assets/images/mohammad_bagheri_rare_1796394431951.webp';
import shahidMortezaAviniRareImg from '../assets/images/morteza_avini_rare_1796394433564.webp';
import shahidFahmidehCommonImg from '../assets/images/fahmideh_common_1796394771112.webp';
import shahidBaqirHakimCommonImg from '../assets/images/baqir_hakim_common_1796394787362.webp';
import shahidMahmoudKavehCommonImg from '../assets/images/mahmoud_kaveh_common_1796394777252.webp';
import shahidHamidBakeriCommonImg from '../assets/images/hamid_bakeri_common_1796394777577.webp';
import shahidYousefKolahdouzCommonImg from '../assets/images/yousef_kolahdouz_common_1796394778965.webp';
import shahidAhmadKazemiCommonImg from '../assets/images/ahmad_kazemi_common_1796395006719.webp';
import shahidMohsenHojajiCommonImg from '../assets/images/mohsen_hojaji_common_1796395011272.webp';
import shahidEbrahimHadiCommonImg from '../assets/images/ebrahim_hadi_common_1796395012186.webp';
import shahidMostafaSadrzadehCommonImg from '../assets/images/mostafa_sadrzadeh_common_1796395014899.webp';
import shahidMohammadAliRajaiCommonImg from '../assets/images/mohammadali_rajai_common_1796395017026.webp';
import shahidJavadBahonarCommonImg from '../assets/images/javad_bahonar_common_1796395017092.webp';
import shahidHassanAyatCommonImg from '../assets/images/hassan_ayat_common_1796395419782.webp';
import shahidRezaDastvarehCommonImg from '../assets/images/reza_dastvareh_common_1796395423212.webp';
import irgcGroundEpicImg from '../assets/images/irgc_ground_epic_1796395675968.webp';
import basijEpicImg from '../assets/images/basij_epic_clean_1796395789990.webp';
import irgcNavyRareImg from '../assets/images/irgc_navy_rare_1796396165272.webp';
import armyNavyRareImg from '../assets/images/army_navy_rare_1796396168502.webp';
import armyAirforceRareImg from '../assets/images/army_airforce_rare_1796396177966.webp';
import hashdShaabiRareImg from '../assets/images/hashd_shaabi_rare_1796396167224.webp';
import kataibHezbollahRareImg from '../assets/images/kataib_hezbollah_rare_1796396168285.webp';
import handalaCommonImg from '../assets/images/handala_common_1796398039307.webp';
import asaibAhlAlhaqCommonImg from '../assets/images/asaib_ahl_alhaq_common_1796398045006.webp';
import nujabaCommonImg from '../assets/images/nujaba_common_1796398058643.webp';
import fatemiyounCommonImg from '../assets/images/fatemiyoun_common_goldlogo_1796399326445.webp';
import zaynabiyounCommonImg from '../assets/images/zaynabiyoun_common_goldlogo_1796399331203.webp';
import hamasCommonImg from '../assets/images/hamas_common_1796398947891.webp';
import nohed65EpicImg from '../assets/images/nohed65_epic_purple_1796399323391.webp';
import saberinEpicImg from '../assets/images/saberin_epic_purple_1796399325270.webp';
import radwanEpicImg from '../assets/images/radwan_epic_purple_1796399613918.webp';
import missileFattah1LegendaryImg from '../assets/images/missile_fattah_1_legendary_1796402369249.webp';
import missileGhadrRareImg from '../assets/images/missile_ghadr_v2_rare_1796469173083.webp';
import missileHajQasemEpicImg from '../assets/images/missile_haj_qasem_v2_epic_1796469172411.webp';
import missileQiamRareImg from '../assets/images/missile_qiam_rare_1796402371864.webp';
import missileHoveizehRareImg from '../assets/images/missile_hoveizeh_rare_1796402371988.webp';
import missileDezfulEpicImg from '../assets/images/missile_dezful_epic_1796402970785.webp';
import missileFateh110RareImg from '../assets/images/missile_fateh110_v2_rare_1796469173871.webp';
import missileZolfagharRareImg from '../assets/images/missile_zolfaghar_v2_rare_1796469190987.webp';
import missileZelzalCommonImg from '../assets/images/missile_zelzal_common_1796404192581.webp';
import missileNazeatCommonImg from '../assets/images/missile_nazeat_common_1796404194186.webp';
import missileNoorCommonImg from '../assets/images/missile_noor_common_1796404193664.webp';
import missileAbuMahdiCommonImg from '../assets/images/missile_abumahdi_common_1796404194219.webp';
import missileRaadCommonImg from '../assets/images/missile_raad_common_1796404193742.webp';
import missileKhalijFarsCommonImg from '../assets/images/missile_khalij_fars_common_1796405831764.webp';
import droneShahed358LegendaryImg from '../assets/images/drone_shahed_358_legendary_1796405831461.webp';
import droneKarrarEpicImg from '../assets/images/drone_karrar_epic_1796405834347.webp';
import droneAbabil3EpicImg from '../assets/images/drone_ababil_3_epic_1796405840443.webp';
import droneGeran5EpicImg from '../assets/images/drone_geran_5_epic_1796405833888.webp';
import droneMohajer6LegendaryImg from '../assets/images/drone_mohajer_6_legendary_1796406432018.webp';
import droneShahed191RareImg from '../assets/images/drone_shahed_191_rare_1796406429766.webp';
import droneRaad3RareImg from '../assets/images/drone_raad_3_rare_1796406431388.webp';
import droneShahed129RareImg from '../assets/images/drone_shahed_129_rare_1796406431639.webp';
import droneFotrosRareImg from '../assets/images/drone_fotros_rare_1796406431968.webp';
import droneCh5RareImg from '../assets/images/drone_ch5_rare_1796406432775.webp';
import droneQaher313CommonImg from '../assets/images/drone_qaher_313_common_1796416102831.webp';
import droneYasirCommonImg from '../assets/images/drone_yasir_common_1796416102239.webp';
import droneAbabil2CommonImg from '../assets/images/drone_ababil_2_common_1796416103561.webp';
import droneHamasehCommonImg from '../assets/images/drone_hamaseh_common_1796416110463.webp';
import droneOrlan10CommonImg from '../assets/images/drone_orlan_10_common_1796416106499.webp';
import droneAksungurEpicImg from '../assets/images/drone_aksungur_epic_1796416106541.webp';
import droneGj11SharpSwordLegendaryImg from '../assets/images/drone_gj11_sharp_sword_legendary_1796416464014.webp';
import droneS70OkhotnikLegendaryImg from '../assets/images/drone_s70_okhotnik_legendary_1796416465621.webp';
import droneZalaLancetEpicImg from '../assets/images/drone_zala_lancet_epic_1796416466294.webp';
import droneWingLoong2EpicImg from '../assets/images/drone_wing_loong_2_epic_1796416467289.webp';
import weaponQbz191EpicImg from '../assets/images/weapon_qbz191_epic_1796417171970.webp';
import weaponAn94EpicImg from '../assets/images/weapon_an94_epic_1796417730084.webp';
import weaponSteyrAugEpicImg from '../assets/images/weapon_steyr_aug_v2_epic_1796482953710.webp';
import weaponAk103RareImg from '../assets/images/weapon_ak103_rare_1796417732955.webp';
import weaponAk74mRareImg from '../assets/images/weapon_ak74m_rare_1796417732827.webp';
import weaponAek971RareImg from '../assets/images/weapon_aek971_rare_1796417734672.webp';
import weaponAsValRareImg from '../assets/images/weapon_as_val_rare_1796417735350.webp';
import weaponVssVintorezRareImg from '../assets/images/weapon_vss_vintorez_rare_1796417831548.webp';
import weaponG3RareImg from '../assets/images/weapon_g3_rare_1796417832285.webp';
import weaponFnFalRareImg from '../assets/images/weapon_fn_fal_rare_1796417928972.webp';
import weaponQbz95RareImg from '../assets/images/weapon_qbz95_rare_1796417834004.webp';
import weaponAkmCommonImg from '../assets/images/weapon_akm_common_1796417836315.webp';
import weaponAk74CommonImg from '../assets/images/weapon_ak74_common_1796417836072.webp';
import weaponAk101CommonImg from '../assets/images/weapon_ak101_common_1796417930036.webp';
import weaponAk203CommonImg from '../assets/images/weapon_ak203_common_1796417930759.webp';
import weaponRpk74CommonImg from '../assets/images/weapon_rpk74_common_1796417932197.webp';
import weaponPkmCommonImg from '../assets/images/weapon_pkm_common_1796417934025.webp';
import weaponDshkCommonImg from '../assets/images/weapon_dshk_common_1796417933216.webp';
import weaponKordCommonImg from '../assets/images/weapon_kord_common_1796418030168.webp';
import weaponSv98CommonImg from '../assets/images/weapon_sv98_common_1796418031311.webp';
import weaponSvchCommonImg from '../assets/images/weapon_svch_common_1796418031327.webp';
import fighterSu35LegendaryImg from '../assets/images/fighter_su35_legendary_1796418971096.webp';
import fighterRafaleLegendaryImg from '../assets/images/fighter_rafale_legendary_1796419022806.webp';
import fighterMig31EpicImg from '../assets/images/fighter_mig31_epic_1796419024602.webp';
import fighterTyphoonEpicImg from '../assets/images/fighter_typhoon_epic_1796419025661.webp';
import fighterSu34EpicImg from '../assets/images/fighter_su34_epic_1796419026166.webp';
import fighterMig29RareImg from '../assets/images/fighter_mig29_rare_1796419062934.webp';
import fighterSu27RareImg from '../assets/images/fighter_su27_rare_1796419064834.webp';
import fighterGripenRareImg from '../assets/images/fighter_gripen_rare_1796419065546.webp';
import fighterMirage2000RareImg from '../assets/images/fighter_mirage2000_rare_1796419065537.webp';
import fighterMig35CommonImg from '../assets/images/fighter_mig35_common_1796419067785.webp';
import fighterJ11CommonImg from '../assets/images/fighter_j11_common_1796419068043.webp';
import fighterJ15CommonImg from '../assets/images/fighter_j15_common_1796419104104.webp';
import fighterJf17CommonImg from '../assets/images/fighter_jf17_common_1796419105166.webp';
import fighterTejasCommonImg from '../assets/images/fighter_tejas_common_1796419106203.webp';
import fighterMig23CommonImg from '../assets/images/fighter_mig23_common_1796419107100.webp';
import heliKa52EpicImg from '../assets/images/heli_ka52_epic_1796419027492.webp';
import heliMi17CommonImg from '../assets/images/heli_mi17_common_1796419108223.webp';
import heliMi8CommonImg from '../assets/images/heli_mi8_common_1796419108472.webp';
import heliMi26EpicImg from '../assets/images/heli_mi26_epic_1796424802067.webp';
import heliToufan2RareImg from '../assets/images/heli_toufan2_v3_rare_1796483000002.webp';
import heliChinookRareImg from '../assets/images/heli_chinook_rare_1796424805278.webp';
import heliShahed285CommonImg from '../assets/images/heli_shahed_common_1796460689283.webp';
import heliSaba248CommonImg from '../assets/images/heli_saba_common_1796460689911.webp';
import heliBell214CommonImg from '../assets/images/heli_bell_common_1796460691371.webp';
import heliPrachandRareImg from '../assets/images/heli_prachand_rare_1796460692178.webp';
import heliMi35mRareImg from '../assets/images/heli_mi35m_rare_1796460692118.webp';
import heliAh1jRareImg from '../assets/images/heli_ah1j_v2_rare_1796482935905.webp';
import heliMi24RareImg from '../assets/images/heli_mi24_v3_rare_1796483000001.webp';
import heliT129RareImg from '../assets/images/heli_t129_v2_rare_1796482943405.webp';
import heliShahed278CommonImg from '../assets/images/heli_shahed278_common_1796461048962.webp';
import heliBell206CommonImg from '../assets/images/heli_bell206_common_1796461049800.webp';
import heliRh53dCommonImg from '../assets/images/heli_rh53d_common_1796461050503.webp';
import heliHarbinZ19CommonImg from '../assets/images/heli_harbin_z19_common_1796463833977.webp';
import fighterF14aLegendaryImg from '../assets/images/fighter_f14a_legendary_1796461711300.webp';
import fighterF4eRareImg from '../assets/images/fighter_f4e_rare_1796461713341.webp';
import fighterYak130RareImg from '../assets/images/fighter_yak130_rare_1796461713127.webp';
import fighterMig25RareImg from '../assets/images/fighter_mig25_rare_1796461713351.webp';
import fighterKaanRareImg from '../assets/images/fighter_kaan_rare_1796461715706.webp';
import fighterSu24CommonImg from '../assets/images/fighter_su24_common_1796461717358.webp';
import fighterSu25CommonImg from '../assets/images/fighter_su25_common_1796463611736.webp';
import fighterSu22CommonImg from '../assets/images/fighter_su22_common_1796463611796.webp';
import fighterF5eCommonImg from '../assets/images/fighter_f5e_common_1796463612159.webp';
import fighterSaeqehCommonImg from '../assets/images/fighter_saeqeh_final_common_1796483400001.webp';
import fighterMirageF1CommonImg from '../assets/images/fighter_mirage_f1_common_1796463614801.webp';
import fighterF7CommonImg from '../assets/images/fighter_f7_common_1796463832000.webp';
import fighterMig21CommonImg from '../assets/images/fighter_mig21_common_1796463615019.webp';
import fighterL15CommonImg from '../assets/images/fighter_l15_common_1796463833254.webp';
import missileQasemBasirEpicImg from '../assets/images/missile_qasem_basir_v2_epic_1796466476238.webp';
import missilePavehEpicImg from '../assets/images/missile_paveh_v2_epic_1796466475182.webp';
import missileRezvanRareImg from '../assets/images/missile_rezvan_v2_rare_1796466486466.webp';
import missileJihadRareImg from '../assets/images/missile_jihad_v2_rare_1796466478414.webp';
import missileZirconRareImg from '../assets/images/missile_zircon_rare_1796463129525.webp';
import missileIskanderMRareImg from '../assets/images/missile_iskander_m_v2_rare_1796467385690.webp';
import missileSayyad4bRareImg from '../assets/images/missile_sayyad4b_v2_rare_1796466479521.webp';
import missileZolfagharBasirRareImg from '../assets/images/missile_zolfaghar_basir_v2_rare_1796466480603.webp';
import missileFath360CommonImg from '../assets/images/missile_fath360_v2_common_1796467387174.webp';
import missileBm450CommonImg from '../assets/images/missile_bm450_v2_common_1796467387940.webp';
import missileFateh313CommonImg from '../assets/images/missile_fateh313_v2_common_1796467388618.webp';
import missileShahab3CommonImg from '../assets/images/missile_shahab3_v2_common_1796467389307.webp';
import missileSoumarCommonImg from '../assets/images/missile_soumar_v2_common_1796467388157.webp';
import missileQaderCommonImg from '../assets/images/missile_qader_v2_common_1796468771807.webp';
import missileNasrCommonImg from '../assets/images/missile_nasr_v2_common_1796468772752.webp';
import missileGhadirCommonImg from '../assets/images/missile_ghadir_v2_common_1796468773341.webp';
import missileTaer2CommonImg from '../assets/images/missile_taer2_v2_common_1796468773467.webp';
import missileAlmasCommonImg from '../assets/images/missile_almas_v2_common_1796468774699.webp';
import missileMisagh3CommonImg from '../assets/images/missile_misagh3_v2_common_1796468776292.webp';
import weaponBaherEpicImg from '../assets/images/weapon_baher_epic_1796469557616.webp';
import weaponMasafRareImg from '../assets/images/weapon_masaf_rare_1796469558612.webp';
import weaponShaherRareImg from '../assets/images/weapon_shaher_rare_1796469558906.webp';
import weaponArashRareImg from '../assets/images/weapon_arash_rare_1796469561511.webp';
import weaponKhaybarKh2002RareImg from '../assets/images/weapon_khaybar_kh2002_rare_1796469560974.webp';
import weaponMp5RareImg from '../assets/images/weapon_mp5_rare_1796469562241.webp';
import weaponZoafCommonImg from '../assets/images/weapon_zoaf_common_1796469857011.webp';
import weaponMakarovCommonImg from '../assets/images/weapon_makarov_common_1796469856772.webp';
import weaponGlock17CommonImg from '../assets/images/weapon_glock17_common_1796469856476.webp';
import weaponBerettaM9CommonImg from '../assets/images/weapon_beretta_m9_final_common_1796483400002.webp';
import weaponMp7CommonImg from '../assets/images/weapon_mp7_common_1796469856007.webp';
import weaponPp19VityazCommonImg from '../assets/images/weapon_pp19_vityaz_common_1796469857515.webp';
import weaponPpsh41CommonImg from '../assets/images/weapon_ppsh41_common_1796470532954.webp';
import weaponSaiga12CommonImg from '../assets/images/weapon_saiga12_common_1796470533213.webp';
import weaponBenelliM4CommonImg from '../assets/images/weapon_benelli_m4_common_1796470533477.webp';
import weaponRpg7CommonImg from '../assets/images/weapon_rpg7_common_1796470532464.webp';
import weaponRpg29CommonImg from '../assets/images/weapon_rpg29_common_1796470532142.webp';
import weaponDehlaviehCommonImg from '../assets/images/weapon_dehlavieh_common_1796470533819.webp';
import weaponSayyad2CommonImg from '../assets/images/weapon_sayyad2_common_1796471055790.webp';
import weaponNakhjirCommonImg from '../assets/images/weapon_nakhjir_common_1796471056058.webp';
import weaponM249SawCommonImg from '../assets/images/weapon_m249_saw_common_1796471055788.webp';
import droneKaman22RareImg from '../assets/images/drone_kaman22_rare_1796471939397.webp';
import droneArash2RareImg from '../assets/images/drone_arash2_rare_1796471943514.webp';
import droneBayraktarTb2RareImg from '../assets/images/drone_bayraktar_tb2_rare_1796471943330.webp';
import droneShahed107RareImg from '../assets/images/drone_shahed107_rare_1796471943170.webp';
import droneSayehCommonImg from '../assets/images/drone_sayeh_common_1796471942235.webp';
import droneGhasedakCommonImg from '../assets/images/drone_ghasedak_common_1796471943373.webp';
import droneHomaVtolCommonImg from '../assets/images/drone_homa_vtol_common_1796472837082.webp';
import droneShahed101CommonImg from '../assets/images/drone_shahed101_common_1796472839718.webp';
import droneMohajer4CommonImg from '../assets/images/drone_mohajer4_common_1796474120480.webp';
import droneKaman12RareImg from '../assets/images/drone_kaman12_rare_1796474123560.webp';
import droneAbabil4CommonImg from '../assets/images/drone_ababil4_common_1796474127896.webp';
import droneAbabil5RareImg from '../assets/images/drone_ababil5_rare_1796474131464.webp';
import droneZalaKubCommonImg from '../assets/images/drone_zalakub_common_1796474133861.webp';
import droneMeraj532CommonImg from '../assets/images/drone_meraj532_common_1796474134187.webp';
import orgSetadkolLegendaryImg from '../assets/images/org_setadkol_legendary_1796475063896.webp';
import orgModLegendaryImg from '../assets/images/org_mod_v3_legendary_1796483100004.webp';
import orgVajaEpicImg from '../assets/images/org_vaja_v2_epic_1796483000005.webp';
import orgSnsfEpicImg from '../assets/images/org_snsf_v3_epic_1796483100003.webp';
import orgTakavaranEpicImg from '../assets/images/org_takavaran_epic_1796475079635.webp';
import orgNezajaRareImg from '../assets/images/org_nezaja_rare_1796475080361.webp';
import orgPadajaRareImg from '../assets/images/org_padaja_rare_1796475469657.webp';
import orgFarajaRareImg from '../assets/images/org_faraja_rare_1796475475075.webp';
import orgHavaniroozRareImg from '../assets/images/org_havanirooz_rare_1796475479468.webp';
import orgAirborne55RareImg from '../assets/images/org_airborne55_rare_1796475486522.webp';
import orgQassamRareImg from '../assets/images/org_qassam_rare_1796475600002.webp';
import orgSarayaCommonImg from '../assets/images/org_saraya_common_1796475600003.webp';
import orgYeganCommonImg from '../assets/images/org_yegan_common_1796476619798.webp';
import orgHavadaryaCommonImg from '../assets/images/org_havadarya_common_1796476624404.webp';
import orgLashkar16CommonImg from '../assets/images/org_lashkar16_common_1796476628237.webp';
import orgTehranCommonImg from '../assets/images/org_tehran_common_1796476628297.webp';
import charKhomeiniLegendaryImg from '../assets/images/char_khomeini_legendary_1796477309540.webp';
import charSattariLegendaryImg from '../assets/images/char_sattari_legendary_1796477307305.webp';
import charPakpourEpicImg from '../assets/images/char_pakpour_epic_1796477310604.webp';
import charRashidEpicImg from '../assets/images/char_rashid_epic_1796477314696.webp';
import charTangsiriEpicImg from '../assets/images/char_tangsiri_epic_1796477318504.webp';
import charShadmaniEpicImg from '../assets/images/char_shadmani_epic_1796477602900.webp';
import charNasirzadehRareImg from '../assets/images/char_nasirzadeh_rare_1796477608070.webp';
import charZahediRareImg from '../assets/images/char_zahedi_rare_1796477611760.webp';
import charShukrRareImg from '../assets/images/char_shukr_rare_1796477614612.webp';
import charAqilRareImg from '../assets/images/char_aqil_rare_1796477617120.webp';
import charDeifRareImg from '../assets/images/char_deif_rare_1796477617451.webp';
import charMbagheriRareImg from '../assets/images/char_mbagheri_rare_1796478153655.webp';
import charAbbasiRareImg from '../assets/images/char_abbasi_rare_1796478151908.webp';
import charTehranchiRareImg from '../assets/images/char_tehranchi_rare_1796478155549.webp';
import charShahriariRareImg from '../assets/images/char_shahriari_rare_1796478157915.webp';
import charRezaeinejadRareImg from '../assets/images/char_rezaeinejad_rare_1796478162331.webp';
import charKeshvariRareImg from '../assets/images/char_keshvari_rare_1796478163183.webp';
import charFakooriRareImg from '../assets/images/char_fakoori_rare_1796478644812.webp';
import charMinouchehrCommonImg from '../assets/images/char_minouchehr_common_1796478658726.webp';
import charZolfaghariCommonImg from '../assets/images/char_zolfaghari_common_1796478652103.webp';
import charAmelianCommonImg from '../assets/images/char_amelian_common_1796478659270.webp';
import charMozaffariCommonImg from '../assets/images/char_mozaffari_common_1796478662858.webp';
import charAlimohamCommonImg from '../assets/images/char_alimoham_common_1796478662686.webp';
import charNaeiniCommonImg from '../assets/images/char_naeini_common_1796479083901.webp';
import charSheikhiyanCommonImg from '../assets/images/char_sheikhiyan_common_1796479085597.webp';
import charBorounesiCommonImg from '../assets/images/char_borounesi_common_1796479089768.webp';
import charDoranCommonImg from '../assets/images/char_doran_common_1796479093063.webp';
import charAlamolhodaCommonImg from '../assets/images/char_alamolhoda_common_1796479096535.webp';
import charChitsazianCommonImg from '../assets/images/char_chitsazian_common_1796479095809.webp';
import charRazaviCommonImg from '../assets/images/char_razavi_common_1796479364191.webp';
import charFallahiCommonImg from '../assets/images/char_fallahi_common_1796479367681.webp';
import charBaghaeiCommonImg from '../assets/images/char_baghaei_common_1796479370045.webp';
import charVazvaeiCommonImg from '../assets/images/char_vazvaei_common_1796479373453.webp';
import charBaghaniCommonImg from '../assets/images/char_baghani_common_1796479373478.webp';
import appIconRoyalBlueImg from '../assets/app-icons/app_icon_royal_blue.webp';
import appIconTealImg from '../assets/app-icons/app_icon_teal.webp';
import appIconEmeraldImg from '../assets/app-icons/app_icon_emerald.webp';
import appIconCoralImg from '../assets/app-icons/app_icon_coral.webp';
import appIconAmberImg from '../assets/app-icons/app_icon_amber.webp';
import appIconFlameImg from '../assets/app-icons/app_icon_flame.webp';
import appIconVioletImg from '../assets/app-icons/app_icon_violet.webp';
import appIconMagentaImg from '../assets/app-icons/app_icon_magenta.webp';
import appIconCrimsonImg from '../assets/app-icons/app_icon_crimson.webp';
import appIconGoldImg from '../assets/app-icons/app_icon_gold.webp';



// =========================================================
// STATIC VITE ASSET GLOB IMPORTS (STANDARD ASCII KEBAB-CASE)
// =========================================================

const ASSET_IMAGE_MODULES = import.meta.glob<string>('../assets/{avatars,cards,banners}/**/*.{webp,png}', {
  eager: true,
  import: 'default',
});

const ASSET_URL_MAP = new Map<string, string>();
for (const [fullPath, url] of Object.entries(ASSET_IMAGE_MODULES)) {
  const relativeKey = fullPath.replace(/^\.\.\/assets\//, '');
  ASSET_URL_MAP.set(relativeKey, url);
}
ASSET_URL_MAP.set('images/missile_kowsar_cruise_1796386904732.webp', missileKowsarImg);
ASSET_URL_MAP.set('images/shahid_abbas_babaei_ref_1796387762359.webp', shahidAbbasBabaeiImg);
ASSET_URL_MAP.set('images/shahid_mehdi_zeinoddin_ref_1796387762033.webp', shahidMehdiZeinoddinImg);
ASSET_URL_MAP.set('images/shahid_hasan_tehrani_moghaddam_1796390450190.webp', shahidTehraniMoghaddamImg);
ASSET_URL_MAP.set('images/shahid_mohammad_baqir_sadr_1796390441073.webp', shahidBaqirSadrImg);
ASSET_URL_MAP.set('images/shahid_abbas_mousavi_1796390740715.webp', shahidAbbasMousaviImg);
ASSET_URL_MAP.set('images/shahid_hossein_kharrazi_1796391189352.webp', shahidHosseinKharraziImg);
ASSET_URL_MAP.set('images/shahid_mohammad_boroujerdi_1796391153963.webp', shahidMohammadBoroujerdiImg);
ASSET_URL_MAP.set('images/shahid_mousavi_epic_1796391157240.webp', shahidMousaviEpicImg);
ASSET_URL_MAP.set('images/shahid_larijani_epic_1796391155983.webp', shahidLarijaniEpicImg);
ASSET_URL_MAP.set('images/shahid_mohammad_jahanara_1796391650854.webp', shahidMohammadJahanaraImg);
ASSET_URL_MAP.set('images/shahid_aliakbar_shiroudi_1796391653041.webp', shahidAliAkbarShiroudiImg);
ASSET_URL_MAP.set('images/shahid_mohsen_fakhrizadeh_1796391654634.webp', shahidMohsenFakhrizadehImg);
ASSET_URL_MAP.set('images/sayyad_shirazi_rare_1796394426706.webp', shahidSayyadShiraziRareImg);
ASSET_URL_MAP.set('images/hasan_bagheri_rare_1796394423135.webp', shahidHasanBagheriRareImg);
ASSET_URL_MAP.set('images/ahmadi_roshan_rare_1796394426388.webp', shahidAhmadiRoshanRareImg);
ASSET_URL_MAP.set('images/hossein_salami_rare_1796394432288.webp', shahidHosseinSalamiRareImg);
ASSET_URL_MAP.set('images/mohammad_bagheri_rare_1796394431951.webp', shahidMohammadBagheriRareImg);
ASSET_URL_MAP.set('images/morteza_avini_rare_1796394433564.webp', shahidMortezaAviniRareImg);
ASSET_URL_MAP.set('images/fahmideh_common_1796394771112.webp', shahidFahmidehCommonImg);
ASSET_URL_MAP.set('images/baqir_hakim_common_1796394787362.webp', shahidBaqirHakimCommonImg);
ASSET_URL_MAP.set('images/mahmoud_kaveh_common_1796394777252.webp', shahidMahmoudKavehCommonImg);
ASSET_URL_MAP.set('images/hamid_bakeri_common_1796394777577.webp', shahidHamidBakeriCommonImg);
ASSET_URL_MAP.set('images/yousef_kolahdouz_common_1796394778965.webp', shahidYousefKolahdouzCommonImg);
ASSET_URL_MAP.set('images/ahmad_kazemi_common_1796395006719.webp', shahidAhmadKazemiCommonImg);
ASSET_URL_MAP.set('images/mohsen_hojaji_common_1796395011272.webp', shahidMohsenHojajiCommonImg);
ASSET_URL_MAP.set('images/ebrahim_hadi_common_1796395012186.webp', shahidEbrahimHadiCommonImg);
ASSET_URL_MAP.set('images/mostafa_sadrzadeh_common_1796395014899.webp', shahidMostafaSadrzadehCommonImg);
ASSET_URL_MAP.set('images/mohammadali_rajai_common_1796395017026.webp', shahidMohammadAliRajaiCommonImg);
ASSET_URL_MAP.set('images/javad_bahonar_common_1796395017092.webp', shahidJavadBahonarCommonImg);
ASSET_URL_MAP.set('images/hassan_ayat_common_1796395419782.webp', shahidHassanAyatCommonImg);
ASSET_URL_MAP.set('images/reza_dastvareh_common_1796395423212.webp', shahidRezaDastvarehCommonImg);
ASSET_URL_MAP.set('images/irgc_ground_epic_1796395675968.webp', irgcGroundEpicImg);
ASSET_URL_MAP.set('images/basij_epic_clean_1796395789990.webp', basijEpicImg);
ASSET_URL_MAP.set('images/irgc_navy_rare_1796396165272.webp', irgcNavyRareImg);
ASSET_URL_MAP.set('images/army_navy_rare_1796396168502.webp', armyNavyRareImg);
ASSET_URL_MAP.set('images/army_airforce_rare_1796396177966.webp', armyAirforceRareImg);
ASSET_URL_MAP.set('images/hashd_shaabi_rare_1796396167224.webp', hashdShaabiRareImg);
ASSET_URL_MAP.set('images/kataib_hezbollah_rare_1796396168285.webp', kataibHezbollahRareImg);
ASSET_URL_MAP.set('images/handala_common_1796398039307.webp', handalaCommonImg);
ASSET_URL_MAP.set('images/asaib_ahl_alhaq_common_1796398045006.webp', asaibAhlAlhaqCommonImg);
ASSET_URL_MAP.set('images/nujaba_common_1796398058643.webp', nujabaCommonImg);
ASSET_URL_MAP.set('images/fatemiyoun_common_goldlogo_1796399326445.webp', fatemiyounCommonImg);
ASSET_URL_MAP.set('images/zaynabiyoun_common_goldlogo_1796399331203.webp', zaynabiyounCommonImg);
ASSET_URL_MAP.set('images/hamas_common_1796398947891.webp', hamasCommonImg);
ASSET_URL_MAP.set('images/nohed65_epic_purple_1796399323391.webp', nohed65EpicImg);
ASSET_URL_MAP.set('images/saberin_epic_purple_1796399325270.webp', saberinEpicImg);
ASSET_URL_MAP.set('images/radwan_epic_purple_1796399613918.webp', radwanEpicImg);
ASSET_URL_MAP.set('images/missile_fattah_1_legendary_1796402369249.webp', missileFattah1LegendaryImg);
ASSET_URL_MAP.set('images/missile_ghadr_v2_rare_1796469173083.webp', missileGhadrRareImg);
ASSET_URL_MAP.set('images/missile_haj_qasem_v2_epic_1796469172411.webp', missileHajQasemEpicImg);
ASSET_URL_MAP.set('images/missile_qiam_rare_1796402371864.webp', missileQiamRareImg);
ASSET_URL_MAP.set('images/missile_hoveizeh_rare_1796402371988.webp', missileHoveizehRareImg);
ASSET_URL_MAP.set('images/missile_dezful_epic_1796402970785.webp', missileDezfulEpicImg);
ASSET_URL_MAP.set('images/missile_fateh110_v2_rare_1796469173871.webp', missileFateh110RareImg);
ASSET_URL_MAP.set('images/missile_zolfaghar_v2_rare_1796469190987.webp', missileZolfagharRareImg);
ASSET_URL_MAP.set('images/missile_zelzal_common_1796404192581.webp', missileZelzalCommonImg);
ASSET_URL_MAP.set('images/missile_nazeat_common_1796404194186.webp', missileNazeatCommonImg);
ASSET_URL_MAP.set('images/missile_noor_common_1796404193664.webp', missileNoorCommonImg);
ASSET_URL_MAP.set('images/missile_abumahdi_common_1796404194219.webp', missileAbuMahdiCommonImg);
ASSET_URL_MAP.set('images/missile_raad_common_1796404193742.webp', missileRaadCommonImg);
ASSET_URL_MAP.set('images/missile_khalij_fars_common_1796405831764.webp', missileKhalijFarsCommonImg);
ASSET_URL_MAP.set('images/drone_shahed_358_legendary_1796405831461.webp', droneShahed358LegendaryImg);
ASSET_URL_MAP.set('images/drone_karrar_epic_1796405834347.webp', droneKarrarEpicImg);
ASSET_URL_MAP.set('images/drone_ababil_3_epic_1796405840443.webp', droneAbabil3EpicImg);
ASSET_URL_MAP.set('images/drone_geran_5_epic_1796405833888.webp', droneGeran5EpicImg);
ASSET_URL_MAP.set('images/drone_mohajer_6_legendary_1796406432018.webp', droneMohajer6LegendaryImg);
ASSET_URL_MAP.set('images/drone_shahed_191_rare_1796406429766.webp', droneShahed191RareImg);
ASSET_URL_MAP.set('images/drone_raad_3_rare_1796406431388.webp', droneRaad3RareImg);
ASSET_URL_MAP.set('images/drone_shahed_129_rare_1796406431639.webp', droneShahed129RareImg);
ASSET_URL_MAP.set('images/drone_fotros_rare_1796406431968.webp', droneFotrosRareImg);
ASSET_URL_MAP.set('images/drone_ch5_rare_1796406432775.webp', droneCh5RareImg);
ASSET_URL_MAP.set('images/drone_qaher_313_common_1796416102831.webp', droneQaher313CommonImg);
ASSET_URL_MAP.set('images/drone_yasir_common_1796416102239.webp', droneYasirCommonImg);
ASSET_URL_MAP.set('images/drone_ababil_2_common_1796416103561.webp', droneAbabil2CommonImg);
ASSET_URL_MAP.set('images/drone_hamaseh_common_1796416110463.webp', droneHamasehCommonImg);
ASSET_URL_MAP.set('images/drone_orlan_10_common_1796416106499.webp', droneOrlan10CommonImg);
ASSET_URL_MAP.set('images/drone_aksungur_epic_1796416106541.webp', droneAksungurEpicImg);
ASSET_URL_MAP.set('images/drone_gj11_sharp_sword_legendary_1796416464014.webp', droneGj11SharpSwordLegendaryImg);
ASSET_URL_MAP.set('images/drone_s70_okhotnik_legendary_1796416465621.webp', droneS70OkhotnikLegendaryImg);
ASSET_URL_MAP.set('images/drone_zala_lancet_epic_1796416466294.webp', droneZalaLancetEpicImg);
ASSET_URL_MAP.set('images/drone_wing_loong_2_epic_1796416467289.webp', droneWingLoong2EpicImg);
ASSET_URL_MAP.set('images/weapon_qbz191_epic_1796417171970.webp', weaponQbz191EpicImg);
ASSET_URL_MAP.set('images/weapon_an94_epic_1796417730084.webp', weaponAn94EpicImg);
ASSET_URL_MAP.set('images/weapon_steyr_aug_v2_epic_1796482953710.webp', weaponSteyrAugEpicImg);
ASSET_URL_MAP.set('images/weapon_ak103_rare_1796417732955.webp', weaponAk103RareImg);
ASSET_URL_MAP.set('images/weapon_ak74m_rare_1796417732827.webp', weaponAk74mRareImg);
ASSET_URL_MAP.set('images/weapon_aek971_rare_1796417734672.webp', weaponAek971RareImg);
ASSET_URL_MAP.set('images/weapon_as_val_rare_1796417735350.webp', weaponAsValRareImg);
ASSET_URL_MAP.set('images/weapon_vss_vintorez_rare_1796417831548.webp', weaponVssVintorezRareImg);
ASSET_URL_MAP.set('images/weapon_g3_rare_1796417832285.webp', weaponG3RareImg);
ASSET_URL_MAP.set('images/weapon_fn_fal_rare_1796417928972.webp', weaponFnFalRareImg);
ASSET_URL_MAP.set('images/weapon_qbz95_rare_1796417834004.webp', weaponQbz95RareImg);
ASSET_URL_MAP.set('images/weapon_akm_common_1796417836315.webp', weaponAkmCommonImg);
ASSET_URL_MAP.set('images/weapon_ak74_common_1796417836072.webp', weaponAk74CommonImg);
ASSET_URL_MAP.set('images/weapon_ak101_common_1796417930036.webp', weaponAk101CommonImg);
ASSET_URL_MAP.set('images/weapon_ak203_common_1796417930759.webp', weaponAk203CommonImg);
ASSET_URL_MAP.set('images/weapon_rpk74_common_1796417932197.webp', weaponRpk74CommonImg);
ASSET_URL_MAP.set('images/weapon_pkm_common_1796417934025.webp', weaponPkmCommonImg);
ASSET_URL_MAP.set('images/weapon_dshk_common_1796417933216.webp', weaponDshkCommonImg);
ASSET_URL_MAP.set('images/weapon_kord_common_1796418030168.webp', weaponKordCommonImg);
ASSET_URL_MAP.set('images/weapon_sv98_common_1796418031311.webp', weaponSv98CommonImg);
ASSET_URL_MAP.set('images/weapon_svch_common_1796418031327.webp', weaponSvchCommonImg);
ASSET_URL_MAP.set('images/fighter_su35_legendary_1796418971096.webp', fighterSu35LegendaryImg);
ASSET_URL_MAP.set('images/fighter_rafale_legendary_1796419022806.webp', fighterRafaleLegendaryImg);
ASSET_URL_MAP.set('images/fighter_mig31_epic_1796419024602.webp', fighterMig31EpicImg);
ASSET_URL_MAP.set('images/fighter_typhoon_epic_1796419025661.webp', fighterTyphoonEpicImg);
ASSET_URL_MAP.set('images/fighter_su34_epic_1796419026166.webp', fighterSu34EpicImg);
ASSET_URL_MAP.set('images/fighter_mig29_rare_1796419062934.webp', fighterMig29RareImg);
ASSET_URL_MAP.set('images/fighter_su27_rare_1796419064834.webp', fighterSu27RareImg);
ASSET_URL_MAP.set('images/fighter_gripen_rare_1796419065546.webp', fighterGripenRareImg);
ASSET_URL_MAP.set('images/fighter_mirage2000_rare_1796419065537.webp', fighterMirage2000RareImg);
ASSET_URL_MAP.set('images/fighter_mig35_common_1796419067785.webp', fighterMig35CommonImg);
ASSET_URL_MAP.set('images/fighter_j11_common_1796419068043.webp', fighterJ11CommonImg);
ASSET_URL_MAP.set('images/fighter_j15_common_1796419104104.webp', fighterJ15CommonImg);
ASSET_URL_MAP.set('images/fighter_jf17_common_1796419105166.webp', fighterJf17CommonImg);
ASSET_URL_MAP.set('images/fighter_tejas_common_1796419106203.webp', fighterTejasCommonImg);
ASSET_URL_MAP.set('images/fighter_mig23_common_1796419107100.webp', fighterMig23CommonImg);
ASSET_URL_MAP.set('images/heli_ka52_epic_1796419027492.webp', heliKa52EpicImg);
ASSET_URL_MAP.set('images/heli_mi17_common_1796419108223.webp', heliMi17CommonImg);
ASSET_URL_MAP.set('images/heli_mi8_common_1796419108472.webp', heliMi8CommonImg);
ASSET_URL_MAP.set('images/heli_mi26_epic_1796424802067.webp', heliMi26EpicImg);
ASSET_URL_MAP.set('images/heli_toufan2_v3_rare_1796483000002.webp', heliToufan2RareImg);
ASSET_URL_MAP.set('images/heli_chinook_rare_1796424805278.webp', heliChinookRareImg);
ASSET_URL_MAP.set('images/heli_shahed_common_1796460689283.webp', heliShahed285CommonImg);
ASSET_URL_MAP.set('images/heli_saba_common_1796460689911.webp', heliSaba248CommonImg);
ASSET_URL_MAP.set('images/heli_bell_common_1796460691371.webp', heliBell214CommonImg);
ASSET_URL_MAP.set('images/heli_prachand_rare_1796460692178.webp', heliPrachandRareImg);
ASSET_URL_MAP.set('images/heli_mi35m_rare_1796460692118.webp', heliMi35mRareImg);
ASSET_URL_MAP.set('images/heli_ah1j_v2_rare_1796482935905.webp', heliAh1jRareImg);
ASSET_URL_MAP.set('images/heli_mi24_v3_rare_1796483000001.webp', heliMi24RareImg);
ASSET_URL_MAP.set('images/heli_t129_v2_rare_1796482943405.webp', heliT129RareImg);
ASSET_URL_MAP.set('images/heli_shahed278_common_1796461048962.webp', heliShahed278CommonImg);
ASSET_URL_MAP.set('images/heli_bell206_common_1796461049800.webp', heliBell206CommonImg);
ASSET_URL_MAP.set('images/heli_rh53d_common_1796461050503.webp', heliRh53dCommonImg);
ASSET_URL_MAP.set('images/heli_harbin_z19_common_1796463833977.webp', heliHarbinZ19CommonImg);
ASSET_URL_MAP.set('images/fighter_f14a_legendary_1796461711300.webp', fighterF14aLegendaryImg);
ASSET_URL_MAP.set('images/fighter_f4e_rare_1796461713341.webp', fighterF4eRareImg);
ASSET_URL_MAP.set('images/fighter_yak130_rare_1796461713127.webp', fighterYak130RareImg);
ASSET_URL_MAP.set('images/fighter_mig25_rare_1796461713351.webp', fighterMig25RareImg);
ASSET_URL_MAP.set('images/fighter_kaan_rare_1796461715706.webp', fighterKaanRareImg);
ASSET_URL_MAP.set('images/fighter_su24_common_1796461717358.webp', fighterSu24CommonImg);
ASSET_URL_MAP.set('images/fighter_su25_common_1796463611736.webp', fighterSu25CommonImg);
ASSET_URL_MAP.set('images/fighter_su22_common_1796463611796.webp', fighterSu22CommonImg);
ASSET_URL_MAP.set('images/fighter_f5e_common_1796463612159.webp', fighterF5eCommonImg);
ASSET_URL_MAP.set('images/fighter_saeqeh_final_common_1796483400001.webp', fighterSaeqehCommonImg);
ASSET_URL_MAP.set('images/fighter_mirage_f1_common_1796463614801.webp', fighterMirageF1CommonImg);
ASSET_URL_MAP.set('images/fighter_f7_common_1796463832000.webp', fighterF7CommonImg);
ASSET_URL_MAP.set('images/fighter_mig21_common_1796463615019.webp', fighterMig21CommonImg);
ASSET_URL_MAP.set('images/fighter_l15_common_1796463833254.webp', fighterL15CommonImg);
ASSET_URL_MAP.set('images/missile_qasem_basir_v2_epic_1796466476238.webp', missileQasemBasirEpicImg);
ASSET_URL_MAP.set('images/missile_paveh_v2_epic_1796466475182.webp', missilePavehEpicImg);
ASSET_URL_MAP.set('images/missile_rezvan_v2_rare_1796466486466.webp', missileRezvanRareImg);
ASSET_URL_MAP.set('images/missile_jihad_v2_rare_1796466478414.webp', missileJihadRareImg);
ASSET_URL_MAP.set('images/missile_zircon_rare_1796463129525.webp', missileZirconRareImg);
ASSET_URL_MAP.set('images/missile_iskander_m_v2_rare_1796467385690.webp', missileIskanderMRareImg);
ASSET_URL_MAP.set('images/missile_sayyad4b_v2_rare_1796466479521.webp', missileSayyad4bRareImg);
ASSET_URL_MAP.set('images/missile_zolfaghar_basir_v2_rare_1796466480603.webp', missileZolfagharBasirRareImg);
ASSET_URL_MAP.set('images/missile_fath360_v2_common_1796467387174.webp', missileFath360CommonImg);
ASSET_URL_MAP.set('images/missile_bm450_v2_common_1796467387940.webp', missileBm450CommonImg);
ASSET_URL_MAP.set('images/missile_fateh313_v2_common_1796467388618.webp', missileFateh313CommonImg);
ASSET_URL_MAP.set('images/missile_shahab3_v2_common_1796467389307.webp', missileShahab3CommonImg);
ASSET_URL_MAP.set('images/missile_soumar_v2_common_1796467388157.webp', missileSoumarCommonImg);
ASSET_URL_MAP.set('images/missile_qader_v2_common_1796468771807.webp', missileQaderCommonImg);
ASSET_URL_MAP.set('images/missile_nasr_v2_common_1796468772752.webp', missileNasrCommonImg);
ASSET_URL_MAP.set('images/missile_ghadir_v2_common_1796468773341.webp', missileGhadirCommonImg);
ASSET_URL_MAP.set('images/missile_taer2_v2_common_1796468773467.webp', missileTaer2CommonImg);
ASSET_URL_MAP.set('images/missile_almas_v2_common_1796468774699.webp', missileAlmasCommonImg);
ASSET_URL_MAP.set('images/missile_misagh3_v2_common_1796468776292.webp', missileMisagh3CommonImg);
ASSET_URL_MAP.set('images/weapon_baher_epic_1796469557616.webp', weaponBaherEpicImg);
ASSET_URL_MAP.set('images/weapon_masaf_rare_1796469558612.webp', weaponMasafRareImg);
ASSET_URL_MAP.set('images/weapon_shaher_rare_1796469558906.webp', weaponShaherRareImg);
ASSET_URL_MAP.set('images/weapon_arash_rare_1796469561511.webp', weaponArashRareImg);
ASSET_URL_MAP.set('images/weapon_khaybar_kh2002_rare_1796469560974.webp', weaponKhaybarKh2002RareImg);
ASSET_URL_MAP.set('images/weapon_mp5_rare_1796469562241.webp', weaponMp5RareImg);
ASSET_URL_MAP.set('images/weapon_zoaf_common_1796469857011.webp', weaponZoafCommonImg);
ASSET_URL_MAP.set('images/weapon_makarov_common_1796469856772.webp', weaponMakarovCommonImg);
ASSET_URL_MAP.set('images/weapon_glock17_common_1796469856476.webp', weaponGlock17CommonImg);
ASSET_URL_MAP.set('images/weapon_beretta_m9_final_common_1796483400002.webp', weaponBerettaM9CommonImg);
ASSET_URL_MAP.set('images/weapon_mp7_common_1796469856007.webp', weaponMp7CommonImg);
ASSET_URL_MAP.set('images/weapon_pp19_vityaz_common_1796469857515.webp', weaponPp19VityazCommonImg);
ASSET_URL_MAP.set('images/weapon_ppsh41_common_1796470532954.webp', weaponPpsh41CommonImg);
ASSET_URL_MAP.set('images/weapon_saiga12_common_1796470533213.webp', weaponSaiga12CommonImg);
ASSET_URL_MAP.set('images/weapon_benelli_m4_common_1796470533477.webp', weaponBenelliM4CommonImg);
ASSET_URL_MAP.set('images/weapon_rpg7_common_1796470532464.webp', weaponRpg7CommonImg);
ASSET_URL_MAP.set('images/weapon_rpg29_common_1796470532142.webp', weaponRpg29CommonImg);
ASSET_URL_MAP.set('images/weapon_dehlavieh_common_1796470533819.webp', weaponDehlaviehCommonImg);
ASSET_URL_MAP.set('images/weapon_sayyad2_common_1796471055790.webp', weaponSayyad2CommonImg);
ASSET_URL_MAP.set('images/weapon_nakhjir_common_1796471056058.webp', weaponNakhjirCommonImg);
ASSET_URL_MAP.set('images/weapon_m249_saw_common_1796471055788.webp', weaponM249SawCommonImg);
ASSET_URL_MAP.set('images/drone_kaman22_rare_1796471939397.webp', droneKaman22RareImg);
ASSET_URL_MAP.set('images/drone_arash2_rare_1796471943514.webp', droneArash2RareImg);
ASSET_URL_MAP.set('images/drone_bayraktar_tb2_rare_1796471943330.webp', droneBayraktarTb2RareImg);
ASSET_URL_MAP.set('images/drone_shahed107_rare_1796471943170.webp', droneShahed107RareImg);
ASSET_URL_MAP.set('images/drone_sayeh_common_1796471942235.webp', droneSayehCommonImg);
ASSET_URL_MAP.set('images/drone_ghasedak_common_1796471943373.webp', droneGhasedakCommonImg);
ASSET_URL_MAP.set('images/drone_homa_vtol_common_1796472837082.webp', droneHomaVtolCommonImg);
ASSET_URL_MAP.set('images/drone_shahed101_common_1796472839718.webp', droneShahed101CommonImg);
ASSET_URL_MAP.set('images/drone_mohajer4_common_1796474120480.webp', droneMohajer4CommonImg);
ASSET_URL_MAP.set('images/drone_kaman12_rare_1796474123560.webp', droneKaman12RareImg);
ASSET_URL_MAP.set('images/drone_ababil4_common_1796474127896.webp', droneAbabil4CommonImg);
ASSET_URL_MAP.set('images/drone_ababil5_rare_1796474131464.webp', droneAbabil5RareImg);
ASSET_URL_MAP.set('images/drone_zalakub_common_1796474133861.webp', droneZalaKubCommonImg);
ASSET_URL_MAP.set('images/drone_meraj532_common_1796474134187.webp', droneMeraj532CommonImg);
ASSET_URL_MAP.set('images/org_setadkol_legendary_1796475063896.webp', orgSetadkolLegendaryImg);
ASSET_URL_MAP.set('images/org_mod_v3_legendary_1796483100004.webp', orgModLegendaryImg);
ASSET_URL_MAP.set('images/org_vaja_v2_epic_1796483000005.webp', orgVajaEpicImg);
ASSET_URL_MAP.set('images/org_snsf_v3_epic_1796483100003.webp', orgSnsfEpicImg);
ASSET_URL_MAP.set('images/org_takavaran_epic_1796475079635.webp', orgTakavaranEpicImg);
ASSET_URL_MAP.set('images/org_nezaja_rare_1796475080361.webp', orgNezajaRareImg);
ASSET_URL_MAP.set('images/org_padaja_rare_1796475469657.webp', orgPadajaRareImg);
ASSET_URL_MAP.set('images/org_faraja_rare_1796475475075.webp', orgFarajaRareImg);
ASSET_URL_MAP.set('images/org_havanirooz_rare_1796475479468.webp', orgHavaniroozRareImg);
ASSET_URL_MAP.set('images/org_airborne55_rare_1796475486522.webp', orgAirborne55RareImg);
ASSET_URL_MAP.set('images/org_qassam_rare_1796475600002.webp', orgQassamRareImg);
ASSET_URL_MAP.set('images/org_saraya_common_1796475600003.webp', orgSarayaCommonImg);
ASSET_URL_MAP.set('images/org_yegan_common_1796476619798.webp', orgYeganCommonImg);
ASSET_URL_MAP.set('images/org_havadarya_common_1796476624404.webp', orgHavadaryaCommonImg);
ASSET_URL_MAP.set('images/org_lashkar16_common_1796476628237.webp', orgLashkar16CommonImg);
ASSET_URL_MAP.set('images/org_tehran_common_1796476628297.webp', orgTehranCommonImg);
ASSET_URL_MAP.set('images/char_khomeini_legendary_1796477309540.webp', charKhomeiniLegendaryImg);
ASSET_URL_MAP.set('images/char_sattari_legendary_1796477307305.webp', charSattariLegendaryImg);
ASSET_URL_MAP.set('images/char_pakpour_epic_1796477310604.webp', charPakpourEpicImg);
ASSET_URL_MAP.set('images/char_rashid_epic_1796477314696.webp', charRashidEpicImg);
ASSET_URL_MAP.set('images/char_tangsiri_epic_1796477318504.webp', charTangsiriEpicImg);
ASSET_URL_MAP.set('images/char_shadmani_epic_1796477602900.webp', charShadmaniEpicImg);
ASSET_URL_MAP.set('images/char_nasirzadeh_rare_1796477608070.webp', charNasirzadehRareImg);
ASSET_URL_MAP.set('images/char_zahedi_rare_1796477611760.webp', charZahediRareImg);
ASSET_URL_MAP.set('images/char_shukr_rare_1796477614612.webp', charShukrRareImg);
ASSET_URL_MAP.set('images/char_aqil_rare_1796477617120.webp', charAqilRareImg);
ASSET_URL_MAP.set('images/char_deif_rare_1796477617451.webp', charDeifRareImg);
ASSET_URL_MAP.set('images/char_mbagheri_rare_1796478153655.webp', charMbagheriRareImg);
ASSET_URL_MAP.set('images/char_abbasi_rare_1796478151908.webp', charAbbasiRareImg);
ASSET_URL_MAP.set('images/char_tehranchi_rare_1796478155549.webp', charTehranchiRareImg);
ASSET_URL_MAP.set('images/char_shahriari_rare_1796478157915.webp', charShahriariRareImg);
ASSET_URL_MAP.set('images/char_rezaeinejad_rare_1796478162331.webp', charRezaeinejadRareImg);
ASSET_URL_MAP.set('images/char_keshvari_rare_1796478163183.webp', charKeshvariRareImg);
ASSET_URL_MAP.set('images/char_fakoori_rare_1796478644812.webp', charFakooriRareImg);
ASSET_URL_MAP.set('images/char_minouchehr_common_1796478658726.webp', charMinouchehrCommonImg);
ASSET_URL_MAP.set('images/char_zolfaghari_common_1796478652103.webp', charZolfaghariCommonImg);
ASSET_URL_MAP.set('images/char_amelian_common_1796478659270.webp', charAmelianCommonImg);
ASSET_URL_MAP.set('images/char_mozaffari_common_1796478662858.webp', charMozaffariCommonImg);
ASSET_URL_MAP.set('images/char_alimoham_common_1796478662686.webp', charAlimohamCommonImg);
ASSET_URL_MAP.set('images/char_naeini_common_1796479083901.webp', charNaeiniCommonImg);
ASSET_URL_MAP.set('images/char_sheikhiyan_common_1796479085597.webp', charSheikhiyanCommonImg);
ASSET_URL_MAP.set('images/char_borounesi_common_1796479089768.webp', charBorounesiCommonImg);
ASSET_URL_MAP.set('images/char_doran_common_1796479093063.webp', charDoranCommonImg);
ASSET_URL_MAP.set('images/char_alamolhoda_common_1796479096535.webp', charAlamolhodaCommonImg);
ASSET_URL_MAP.set('images/char_chitsazian_common_1796479095809.webp', charChitsazianCommonImg);
ASSET_URL_MAP.set('images/char_razavi_common_1796479364191.webp', charRazaviCommonImg);
ASSET_URL_MAP.set('images/char_fallahi_common_1796479367681.webp', charFallahiCommonImg);
ASSET_URL_MAP.set('images/char_baghaei_common_1796479370045.webp', charBaghaeiCommonImg);
ASSET_URL_MAP.set('images/char_vazvaei_common_1796479373453.webp', charVazvaeiCommonImg);
ASSET_URL_MAP.set('images/char_baghani_common_1796479373478.webp', charBaghaniCommonImg);

export function resolveAsset(assetPath: string): string {
  return ASSET_URL_MAP.get(assetPath) ?? '';
}

// =========================================================
// 1. AVATARS CATALOG (50 FACELESS VECTOR PORTRAITS — WEBP)
// =========================================================

export const AVATAR_CATALOG: CosmeticItem[] = [
  // --- Common Tier (15) : Starter & Entry (0 -> 780) ---
  {
    id: 'av_steel_hoodie',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 0,
    starter: true,
    imagePath: 'avatars/steel_hoodie.webp',
    imageSrc: resolveAsset('avatars/steel_hoodie.webp'),
  },
  {
    id: 'av_teal_minimal_tee',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 460,
    imagePath: 'avatars/teal_minimal_tee.webp',
    imageSrc: resolveAsset('avatars/teal_minimal_tee.webp'),
  },
  {
    id: 'av_gold_shirt_youth',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 480,
    imagePath: 'avatars/gold_shirt_youth.webp',
    imageSrc: resolveAsset('avatars/gold_shirt_youth.webp'),
  },
  {
    id: 'av_teal_zip_hoodie',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 490,
    imagePath: 'avatars/teal_zip_hoodie.webp',
    imageSrc: resolveAsset('avatars/teal_zip_hoodie.webp'),
  },
  {
    id: 'av_sky_city_cadet',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 510,
    imagePath: 'avatars/sky_city_cadet.webp',
    imageSrc: resolveAsset('avatars/sky_city_cadet.webp'),
  },
  {
    id: 'av_teal_traveler',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 520,
    imagePath: 'avatars/teal_traveler.webp',
    imageSrc: resolveAsset('avatars/teal_traveler.webp'),
  },
  {
    id: 'av_blue_campus_youth',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 540,
    imagePath: 'avatars/blue_campus_youth.webp',
    imageSrc: resolveAsset('avatars/blue_campus_youth.webp'),
  },
  {
    id: 'av_berry_cap_hoodie',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 560,
    imagePath: 'avatars/berry_cap_hoodie.webp',
    imageSrc: resolveAsset('avatars/berry_cap_hoodie.webp'),
  },
  {
    id: 'av_amber_cap_scout',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 580,
    imagePath: 'avatars/amber_cap_scout.webp',
    imageSrc: resolveAsset('avatars/amber_cap_scout.webp'),
  },
  {
    id: 'av_crimson_hijab_grace',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 620,
    imagePath: 'avatars/crimson_hijab_grace.webp',
    imageSrc: resolveAsset('avatars/crimson_hijab_grace.webp'),
  },
  {
    id: 'av_steel_beanie_youth',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 640,
    imagePath: 'avatars/steel_beanie_youth.webp',
    imageSrc: resolveAsset('avatars/steel_beanie_youth.webp'),
  },
  {
    id: 'av_gold_hijab_dawn',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 660,
    imagePath: 'avatars/gold_hijab_dawn.webp',
    imageSrc: resolveAsset('avatars/gold_hijab_dawn.webp'),
  },
  {
    id: 'av_rust_journalist',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 690,
    imagePath: 'avatars/rust_journalist.webp',
    imageSrc: resolveAsset('avatars/rust_journalist.webp'),
  },
  {
    id: 'av_red_night_runner',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 740,
    imagePath: 'avatars/red_night_runner.webp',
    imageSrc: resolveAsset('avatars/red_night_runner.webp'),
  },
  {
    id: 'av_orange_engineer',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'common',
    price: 780,
    imagePath: 'avatars/orange_engineer.webp',
    imageSrc: resolveAsset('avatars/orange_engineer.webp'),
  },

  // --- Rare Tier (14) : Field & Tactical (1480 -> 2350) ---
  {
    id: 'av_red_camo_scarf',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1480,
    imagePath: 'avatars/red_camo_scarf.webp',
    imageSrc: resolveAsset('avatars/red_camo_scarf.webp'),
  },
  {
    id: 'av_teal_beanie_beard',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1520,
    imagePath: 'avatars/teal_beanie_beard.webp',
    imageSrc: resolveAsset('avatars/teal_beanie_beard.webp'),
  },
  {
    id: 'av_forest_beret_scout',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1550,
    imagePath: 'avatars/forest_beret_scout.webp',
    imageSrc: resolveAsset('avatars/forest_beret_scout.webp'),
  },
  {
    id: 'av_olive_radio_sister',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1620,
    imagePath: 'avatars/olive_radio_sister.webp',
    imageSrc: resolveAsset('avatars/olive_radio_sister.webp'),
  },
  {
    id: 'av_green_winter_ranger',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1680,
    imagePath: 'avatars/green_winter_ranger.webp',
    imageSrc: resolveAsset('avatars/green_winter_ranger.webp'),
  },
  {
    id: 'av_green_desert_trooper',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1750,
    imagePath: 'avatars/green_desert_trooper.webp',
    imageSrc: resolveAsset('avatars/green_desert_trooper.webp'),
  },
  {
    id: 'av_amber_cap_chafiyeh',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1790,
    imagePath: 'avatars/amber_cap_chafiyeh.webp',
    imageSrc: resolveAsset('avatars/amber_cap_chafiyeh.webp'),
  },
  {
    id: 'av_emerald_vanguard',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1850,
    imagePath: 'avatars/emerald_vanguard.webp',
    imageSrc: resolveAsset('avatars/emerald_vanguard.webp'),
  },
  {
    id: 'av_teal_shades_beard',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1920,
    imagePath: 'avatars/teal_shades_beard.webp',
    imageSrc: resolveAsset('avatars/teal_shades_beard.webp'),
  },
  {
    id: 'av_violet_comms_sister',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1950,
    imagePath: 'avatars/violet_comms_sister.webp',
    imageSrc: resolveAsset('avatars/violet_comms_sister.webp'),
  },
  {
    id: 'av_red_dawn_vanguard',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 2050,
    imagePath: 'avatars/red_dawn_vanguard.webp',
    imageSrc: resolveAsset('avatars/red_dawn_vanguard.webp'),
  },
  {
    id: 'av_red_chafiyeh_youth',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 2150,
    imagePath: 'avatars/red_chafiyeh_youth.webp',
    imageSrc: resolveAsset('avatars/red_chafiyeh_youth.webp'),
  },
  {
    id: 'av_forest_jtac',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 2280,
    imagePath: 'avatars/forest_jtac.webp',
    imageSrc: resolveAsset('avatars/forest_jtac.webp'),
  },
  {
    id: 'av_purple_tactical_sister',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'rare',
    price: 2350,
    imagePath: 'avatars/purple_tactical_sister.webp',
    imageSrc: resolveAsset('avatars/purple_tactical_sister.webp'),
  },

  // --- Epic Tier (12) : Specialists & Commanders (3850 -> 5600) ---
  {
    id: 'av_olive_commando',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 3850,
    imagePath: 'avatars/olive_commando.webp',
    imageSrc: resolveAsset('avatars/olive_commando.webp'),
  },
  {
    id: 'av_plum_camo_operator',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 3900,
    imagePath: 'avatars/plum_camo_operator.webp',
    imageSrc: resolveAsset('avatars/plum_camo_operator.webp'),
  },
  {
    id: 'av_orange_recon_earpro',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4100,
    imagePath: 'avatars/orange_recon_earpro.webp',
    imageSrc: resolveAsset('avatars/orange_recon_earpro.webp'),
  },
  {
    id: 'av_red_helmet_chafiyeh',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4300,
    imagePath: 'avatars/red_helmet_chafiyeh.webp',
    imageSrc: resolveAsset('avatars/red_helmet_chafiyeh.webp'),
  },
  {
    id: 'av_amber_white_turban',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4400,
    imagePath: 'avatars/amber_white_turban.webp',
    imageSrc: resolveAsset('avatars/amber_white_turban.webp'),
  },
  {
    id: 'av_gold_paratrooper',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4600,
    imagePath: 'avatars/gold_paratrooper.webp',
    imageSrc: resolveAsset('avatars/gold_paratrooper.webp'),
  },
  {
    id: 'av_purple_beret_officer',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4800,
    imagePath: 'avatars/purple_beret_officer.webp',
    imageSrc: resolveAsset('avatars/purple_beret_officer.webp'),
  },
  {
    id: 'av_magenta_maroon_beret',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4950,
    imagePath: 'avatars/magenta_maroon_beret.webp',
    imageSrc: resolveAsset('avatars/magenta_maroon_beret.webp'),
  },
  {
    id: 'av_purple_medic_sister',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 5100,
    imagePath: 'avatars/purple_medic_sister.webp',
    imageSrc: resolveAsset('avatars/purple_medic_sister.webp'),
  },
  {
    id: 'av_crimson_headband',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 5200,
    imagePath: 'avatars/crimson_headband.webp',
    imageSrc: resolveAsset('avatars/crimson_headband.webp'),
  },
  {
    id: 'av_navy_swat_operator',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 5400,
    imagePath: 'avatars/navy_swat_operator.webp',
    imageSrc: resolveAsset('avatars/navy_swat_operator.webp'),
  },
  {
    id: 'av_navy_sister_officer',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'epic',
    price: 5600,
    imagePath: 'avatars/navy_sister_officer.webp',
    imageSrc: resolveAsset('avatars/navy_sister_officer.webp'),
  },

  // --- Legendary Tier (9) : Elite & Iconic (11200 -> 15800) ---
  {
    id: 'av_amber_chafiyeh',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 11200,
    imagePath: 'avatars/amber_chafiyeh.webp',
    imageSrc: resolveAsset('avatars/amber_chafiyeh.webp'),
  },
  {
    id: 'av_purple_cipher',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 12200,
    imagePath: 'avatars/purple_cipher.webp',
    imageSrc: resolveAsset('avatars/purple_cipher.webp'),
  },
  {
    id: 'av_crimson_phantom',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 12600,
    imagePath: 'avatars/crimson_phantom.webp',
    imageSrc: resolveAsset('avatars/crimson_phantom.webp'),
  },
  {
    id: 'av_navy_admiral',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 13400,
    imagePath: 'avatars/navy_admiral.webp',
    imageSrc: resolveAsset('avatars/navy_admiral.webp'),
  },
  {
    id: 'av_violet_shadow_hood',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 13800,
    imagePath: 'avatars/violet_shadow_hood.webp',
    imageSrc: resolveAsset('avatars/violet_shadow_hood.webp'),
  },
  {
    id: 'av_lime_nvg_commando',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 14200,
    imagePath: 'avatars/lime_nvg_commando.webp',
    imageSrc: resolveAsset('avatars/lime_nvg_commando.webp'),
  },
  {
    id: 'av_silver_strategist',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 14800,
    imagePath: 'avatars/silver_strategist.webp',
    imageSrc: resolveAsset('avatars/silver_strategist.webp'),
  },
  {
    id: 'av_cyan_jet_pilot',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 15400,
    imagePath: 'avatars/cyan_jet_pilot.webp',
    imageSrc: resolveAsset('avatars/cyan_jet_pilot.webp'),
  },
  {
    id: 'av_blue_viper_pilot',
    category: 'avatar',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 15800,
    imagePath: 'avatars/blue_viper_pilot.webp',
    imageSrc: resolveAsset('avatars/blue_viper_pilot.webp'),
  },
];

// =========================================================
// 2. ARCHITECTURAL & METALLIC AVATAR FRAMES CATALOG (16 SKINS)
// Refined palette: Silver, Black, Gold, Cream, Olive Drab, Blue & Deep Navy
// =========================================================

export const FRAME_CATALOG: CosmeticItem[] = [
  {
    id: 'fr_none',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'common',
    price: 0,
    starter: true,
  },
  {
    id: 'fr_silver',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'common',
    price: 480,
  },
  {
    id: 'fr_cream_ivory',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'common',
    price: 580,
  },
  {
    id: 'fr_graphite',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'common',
    price: 680,
  },
  {
    id: 'fr_olive_tactical',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'common',
    price: 790,
  },
  {
    id: 'fr_navy_matte',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1350,
  },
  {
    id: 'fr_emerald_pulse',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1650,
  },
  {
    id: 'fr_neon_blue',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'rare',
    price: 1950,
  },
  {
    id: 'fr_cream_gold',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'rare',
    price: 2300,
  },
  {
    id: 'fr_black_silver',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'epic',
    price: 3400,
  },
  {
    id: 'fr_cyber_dual',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4100,
  },
  {
    id: 'fr_crystal_violet',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'epic',
    price: 4800,
  },
  {
    id: 'fr_olive_command',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'epic',
    price: 5600,
  },
  {
    id: 'fr_golden_halo',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 9800,
  },
  {
    id: 'fr_black_gold',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 12500,
  },
  {
    id: 'fr_solar_flare',
    category: 'frame',
    name: '',
    description: '',
    rarity: 'legendary',
    price: 15500,
  },
];

// =========================================================
// 3. COLLECTIBLE CARDS CATALOG (EXPANDABLE TO 300 UNIQUE CARDS)
// =========================================================

interface RawCardSpec {
  id: string;
  imagePath: string;
  name: string;
  cardCategory: CardThemeCategory;
  cardSubType?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price: number;
}

const COMMON_CARD_SPECS: RawCardSpec[] = [
  // 1) شخصیت‌ها و شهدا (معمولی — نقره‌ای و سفید)
  {
    id: 'cd_com_char_fahmideh',
    imagePath: 'images/fahmideh_common_1796394771112.webp',
    name: 'شهید محمدحسین فهمیده',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_char_baqir_hakim',
    imagePath: 'images/baqir_hakim_common_1796394787362.webp',
    name: 'شهید محمدباقر حکیم',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_char_mahmoud_kaveh',
    imagePath: 'images/mahmoud_kaveh_common_1796394777252.webp',
    name: 'شهید محمود کاوه',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_char_hamid_bakeri',
    imagePath: 'images/hamid_bakeri_common_1796394777577.webp',
    name: 'شهید حمید باکری',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1600,
  },
  {
    id: 'cd_com_char_yousef_kolahdouz',
    imagePath: 'images/yousef_kolahdouz_common_1796394778965.webp',
    name: 'شهید یوسف کلاهدوز',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1650,
  },
  {
    id: 'cd_com_char_ahmad_kazemi',
    imagePath: 'images/ahmad_kazemi_common_1796395006719.webp',
    name: 'شهید احمد کاظمی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1700,
  },
  {
    id: 'cd_com_char_mohsen_hojaji',
    imagePath: 'images/mohsen_hojaji_common_1796395011272.webp',
    name: 'شهید محسن حججی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1750,
  },
  {
    id: 'cd_com_char_ebrahim_hadi',
    imagePath: 'images/ebrahim_hadi_common_1796395012186.webp',
    name: 'شهید ابراهیم هادی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1800,
  },
  {
    id: 'cd_com_char_mostafa_sadrzadeh',
    imagePath: 'images/mostafa_sadrzadeh_common_1796395014899.webp',
    name: 'شهید مصطفی صدرزاده',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1850,
  },
  {
    id: 'cd_com_char_mohammadali_rajai',
    imagePath: 'images/mohammadali_rajai_common_1796395017026.webp',
    name: 'شهید محمدعلی رجایی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1900,
  },
  {
    id: 'cd_com_char_javad_bahonar',
    imagePath: 'images/javad_bahonar_common_1796395017092.webp',
    name: 'شهید محمدجواد باهنر',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1950,
  },
  {
    id: 'cd_com_char_hassan_ayat',
    imagePath: 'images/hassan_ayat_common_1796395419782.webp',
    name: 'شهید حسن آیت',
    cardCategory: 'characters',
    rarity: 'common',
    price: 2000,
  },
  {
    id: 'cd_com_char_reza_dastvareh',
    imagePath: 'images/reza_dastvareh_common_1796395423212.webp',
    name: 'شهید رضا دستواره',
    cardCategory: 'characters',
    rarity: 'common',
    price: 2050,
  },
  {
    id: 'cd_com_char_minouchehr',
    imagePath: 'images/char_minouchehr_common_1796478658726.webp',
    name: 'شهید عبدالحمید مینوچهر',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_char_zolfaghari',
    imagePath: 'images/char_zolfaghari_common_1796478652103.webp',
    name: 'شهید احمدرضا ذوالفقاری',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_char_jabal_amelian',
    imagePath: 'images/char_amelian_common_1796478659270.webp',
    name: 'شهید حسین جبل عاملیان',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1460,
  },
  {
    id: 'cd_com_char_mozaffarinia',
    imagePath: 'images/char_mozaffari_common_1796478662858.webp',
    name: 'شهید رضا مظفری‌نیا',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_char_alimohammadi',
    imagePath: 'images/char_alimoham_common_1796478662686.webp',
    name: 'شهید مسعود علی‌محمدی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_char_naeini',
    imagePath: 'images/char_naeini_common_1796479083901.webp',
    name: 'شهید علی‌محمد نائینی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1490,
  },
  {
    id: 'cd_com_char_sheikhiyan',
    imagePath: 'images/char_sheikhiyan_common_1796479085597.webp',
    name: 'شهید داوود شیخیان',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1470,
  },
  {
    id: 'cd_com_char_borounesi',
    imagePath: 'images/char_borounesi_common_1796479089768.webp',
    name: 'شهید عبدالحسین برونسی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1580,
  },
  {
    id: 'cd_com_char_doran',
    imagePath: 'images/char_doran_common_1796479093063.webp',
    name: 'شهید عباس دوران',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1560,
  },
  {
    id: 'cd_com_char_alamolhoda',
    imagePath: 'images/char_alamolhoda_common_1796479096535.webp',
    name: 'شهید حسین علم‌الهدی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1540,
  },
  {
    id: 'cd_com_char_chitsazian',
    imagePath: 'images/char_chitsazian_common_1796479095809.webp',
    name: 'شهید علی چیت‌سازیان',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1510,
  },
  {
    id: 'cd_com_char_razavi',
    imagePath: 'images/char_razavi_common_1796479364191.webp',
    name: 'شهید محمدتقی رضوی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_char_fallahi',
    imagePath: 'images/char_fallahi_common_1796479367681.webp',
    name: 'شهید ولی‌الله فلاحی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1530,
  },
  {
    id: 'cd_com_char_baghaei',
    imagePath: 'images/char_baghaei_common_1796479370045.webp',
    name: 'شهید مجید بقایی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_char_vazvaei',
    imagePath: 'images/char_vazvaei_common_1796479373453.webp',
    name: 'شهید محسن وزوایی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_char_baghani',
    imagePath: 'images/char_baghani_common_1796479373478.webp',
    name: 'شهید هادی باغبانی',
    cardCategory: 'characters',
    rarity: 'common',
    price: 1440,
  },

  // 2) ارگان‌های نظامی (معمولی — نقره‌ای و سفید)
  {
    id: 'cd_com_org_handala',
    imagePath: 'images/handala_common_1796398039307.webp',
    name: 'گروه هنزله',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_org_asaib_ahl_alhaq',
    imagePath: 'images/asaib_ahl_alhaq_common_1796398045006.webp',
    name: 'عصائب اهل‌الحق عراق',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1400,
  },
  {
    id: 'cd_com_org_nujaba',
    imagePath: 'images/nujaba_common_1796398058643.webp',
    name: 'حرکت حزب‌الله النجباء',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_org_fatemiyoun',
    imagePath: 'images/fatemiyoun_common_goldlogo_1796399326445.webp',
    name: 'تیپ فاطمیون',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_org_zaynabiyoun',
    imagePath: 'images/zaynabiyoun_common_goldlogo_1796399331203.webp',
    name: 'تیپ زینبیون',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_org_hamas',
    imagePath: 'images/hamas_common_1796398947891.webp',
    name: 'حماس',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1600,
  },
  {
    id: 'cd_com_org_saraya',
    imagePath: 'images/org_saraya_common_1796475600003.webp',
    name: 'سرایا القدس',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1580,
  },
  {
    id: 'cd_com_org_yegan_vizheh',
    imagePath: 'images/org_yegan_common_1796476619798.webp',
    name: 'فرماندهی یگان‌های ویژه فراجا',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_org_havadarya',
    imagePath: 'images/org_havadarya_common_1796476624404.webp',
    name: 'فرماندهی هوادریای نداجا',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_org_lashkar16',
    imagePath: 'images/org_lashkar16_common_1796476628237.webp',
    name: 'لشکر ۱۶ زرهی قزوین',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1440,
  },
  {
    id: 'cd_com_org_sepah_tehran',
    imagePath: 'images/org_tehran_common_1796476628297.webp',
    name: 'سپاه محمد رسول‌الله تهران بزرگ',
    cardCategory: 'organizations',
    rarity: 'common',
    price: 1540,
  },

  // 3) موشک‌ها (17)
  {
    id: 'cd_com_msl_zelzal',
    imagePath: 'images/missile_zelzal_common_1796404192581.webp',
    name: 'موشک بالستیک زلزال',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1200,
  },
  {
    id: 'cd_com_msl_nazeat',
    imagePath: 'images/missile_nazeat_common_1796404194186.webp',
    name: 'موشک بالستیک نازعات',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1250,
  },
  {
    id: 'cd_com_msl_noor',
    imagePath: 'images/missile_noor_common_1796404193664.webp',
    name: 'موشک کروز ضدکشتی نور',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_msl_abumahdi',
    imagePath: 'images/missile_abumahdi_common_1796404194219.webp',
    name: 'موشک کروز ضدکشتی ابومهدی',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_msl_raad',
    imagePath: 'images/missile_raad_common_1796404193742.webp',
    name: 'موشک کروز رعد',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1400,
  },
  {
    id: 'cd_com_msl_khalijfars',
    imagePath: 'images/missile_khalij_fars_common_1796405831764.webp',
    name: 'موشک بالستیک ضد کشتی خلیج فارس',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_msl_fath360',
    imagePath: 'images/missile_fath360_v2_common_1796467387174.webp',
    name: 'موشک بالستیک تاکتیکی فتح ۳۶۰',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_msl_bm450',
    imagePath: 'images/missile_bm450_v2_common_1796467387940.webp',
    name: 'موشک بالستیک تاکتیکی BM450',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_msl_fateh313',
    imagePath: 'images/missile_fateh313_v2_common_1796467388618.webp',
    name: 'موشک بالستیک فاتح ۳۱۳',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_msl_shahab3',
    imagePath: 'images/missile_shahab3_v2_common_1796467389307.webp',
    name: 'موشک بالستیک شهاب ۳',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1400,
  },
  {
    id: 'cd_com_msl_soumar',
    imagePath: 'images/missile_soumar_v2_common_1796467388157.webp',
    name: 'موشک کروز دوربرد سومار',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_msl_qader',
    imagePath: 'images/missile_qader_v2_common_1796468771807.webp',
    name: 'موشک کروز دریایی قادر',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1380,
  },
  {
    id: 'cd_com_msl_nasr',
    imagePath: 'images/missile_nasr_v2_common_1796468772752.webp',
    name: 'موشک کروز دریایی نصر',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1320,
  },
  {
    id: 'cd_com_msl_ghadir',
    imagePath: 'images/missile_ghadir_v2_common_1796468773341.webp',
    name: 'موشک کروز دریایی غدیر',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1460,
  },
  {
    id: 'cd_com_msl_taer2',
    imagePath: 'images/missile_taer2_v2_common_1796468773467.webp',
    name: 'موشک پدافندی طائر ۲ (سوم خرداد)',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_msl_almas',
    imagePath: 'images/missile_almas_v2_common_1796468774699.webp',
    name: 'موشک ضدتانک الماس (Top-Attack)',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1420,
  },
  {
    id: 'cd_com_msl_misagh3',
    imagePath: 'images/missile_misagh3_v2_common_1796468776292.webp',
    name: 'موشک دوش‌پرتاب میثاق ۳',
    cardCategory: 'missiles',
    rarity: 'common',
    price: 1300,
  },

  // 4) پهپادها (5)
  {
    id: 'cd_com_drn_qaher313',
    imagePath: 'images/drone_qaher_313_common_1796416102831.webp',
    name: 'پهپاد قاهر ۳۱۳',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_drn_yasir',
    imagePath: 'images/drone_yasir_common_1796416102239.webp',
    name: 'پهپاد یسیر',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1300,
  },
  {
    id: 'cd_com_drn_ababil2',
    imagePath: 'images/drone_ababil_2_common_1796416103561.webp',
    name: 'پهپاد ابابیل ۲',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_drn_hamaseh',
    imagePath: 'images/drone_hamaseh_common_1796416110463.webp',
    name: 'پهپاد حماسه',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_drn_orlan10',
    imagePath: 'images/drone_orlan_10_common_1796416106499.webp',
    name: 'پهپاد Orlan-10',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1400,
  },
  {
    id: 'cd_com_drn_sayeh',
    imagePath: 'images/drone_sayeh_common_1796471942235.webp',
    name: 'پهپاد رهگیر حرارتی سایه',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_drn_ghasedak',
    imagePath: 'images/drone_ghasedak_common_1796471943373.webp',
    name: 'ریزپهپاد قاصدک',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1250,
  },
  {
    id: 'cd_com_drn_homa',
    imagePath: 'images/drone_homa_vtol_common_1796472837082.webp',
    name: 'پهپاد عمودپرواز هما',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_drn_shahed101',
    imagePath: 'images/drone_shahed101_common_1796472839718.webp',
    name: 'پهپاد شاهد ۱۰۱',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1380,
  },
  {
    id: 'cd_com_drn_mohajer4',
    imagePath: 'images/drone_mohajer4_common_1796474120480.webp',
    name: 'پهپاد مهاجر ۴',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_drn_ababil4',
    imagePath: 'images/drone_ababil4_common_1796474127896.webp',
    name: 'پهپاد ابابیل ۴',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_drn_zala_kub',
    imagePath: 'images/drone_zalakub_common_1796474133861.webp',
    name: 'پهپاد ZALA KUB',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1380,
  },
  {
    id: 'cd_com_drn_meraj532',
    imagePath: 'images/drone_meraj532_common_1796474134187.webp',
    name: 'پهپاد معراج ۵۳۲',
    cardCategory: 'drones',
    rarity: 'common',
    price: 1420,
  },

  // 5) اسلحه‌ها (16)
  {
    id: 'cd_com_wpn_akm',
    imagePath: 'images/weapon_akm_common_1796417836315.webp',
    name: 'AKM',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_wpn_ak74',
    imagePath: 'images/weapon_ak74_common_1796417836072.webp',
    name: 'AK-74',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1380,
  },
  {
    id: 'cd_com_wpn_ak101',
    imagePath: 'images/weapon_ak101_common_1796417930036.webp',
    name: 'AK-101',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1420,
  },
  {
    id: 'cd_com_wpn_ak203',
    imagePath: 'images/weapon_ak203_common_1796417930759.webp',
    name: 'AK-203',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_wpn_rpk74',
    imagePath: 'images/weapon_rpk74_common_1796417932197.webp',
    name: 'RPK-74',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_wpn_pkm',
    imagePath: 'images/weapon_pkm_common_1796417934025.webp',
    name: 'PKM',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_wpn_dshk',
    imagePath: 'images/weapon_dshk_common_1796417933216.webp',
    name: 'DShK',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_wpn_kord',
    imagePath: 'images/weapon_kord_common_1796418030168.webp',
    name: 'Kord',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1580,
  },
  {
    id: 'cd_com_wpn_sv98',
    imagePath: 'images/weapon_sv98_common_1796418031311.webp',
    name: 'SV-98',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1600,
  },
  {
    id: 'cd_com_wpn_svch',
    imagePath: 'images/weapon_svch_common_1796418031327.webp',
    name: 'SVCh',
    cardCategory: 'weapons',
    rarity: 'common',
    price: 1620,
  },
  {
    id: 'cd_com_wpn_zoaf',
    imagePath: 'images/weapon_zoaf_common_1796469857011.webp',
    name: 'کلت بومی زعاف (Zoaf)',
    cardCategory: 'weapons',
    cardSubType: 'کلت کمری سازمانی',
    rarity: 'common',
    price: 1320,
  },
  {
    id: 'cd_com_wpn_makarov',
    imagePath: 'images/weapon_makarov_common_1796469856772.webp',
    name: 'کلت ماکاروف (PM)',
    cardCategory: 'weapons',
    cardSubType: 'کلت کمری سازمانی',
    rarity: 'common',
    price: 1280,
  },
  {
    id: 'cd_com_wpn_glock17',
    imagePath: 'images/weapon_glock17_common_1796469856476.webp',
    name: 'کلت گلاک ۱۷ (Glock 17)',
    cardCategory: 'weapons',
    cardSubType: 'کلت کمری سازمانی',
    rarity: 'common',
    price: 1460,
  },
  {
    id: 'cd_com_wpn_beretta_m9',
    imagePath: 'images/weapon_beretta_m9_final_common_1796483400002.webp',
    name: 'کلت برتا M9',
    cardCategory: 'weapons',
    cardSubType: 'کلت کمری سازمانی',
    rarity: 'common',
    price: 1420,
  },
  {
    id: 'cd_com_wpn_mp7',
    imagePath: 'images/weapon_mp7_common_1796469856007.webp',
    name: 'مسلسل دستی HK MP7',
    cardCategory: 'weapons',
    cardSubType: 'مسلسل دستی (SMG)',
    rarity: 'common',
    price: 1540,
  },
  {
    id: 'cd_com_wpn_pp19_vityaz',
    imagePath: 'images/weapon_pp19_vityaz_common_1796469857515.webp',
    name: 'مسلسل دستی PP-19 Vityaz',
    cardCategory: 'weapons',
    cardSubType: 'مسلسل دستی (SMG)',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_wpn_ppsh41',
    imagePath: 'images/weapon_ppsh41_common_1796470532954.webp',
    name: 'مسلسل دستی PPSh-41 / تندر',
    cardCategory: 'weapons',
    cardSubType: 'مسلسل دستی (SMG)',
    rarity: 'common',
    price: 1340,
  },
  {
    id: 'cd_com_wpn_saiga12',
    imagePath: 'images/weapon_saiga12_common_1796470533213.webp',
    name: 'شاتگان رزمی Saiga-12',
    cardCategory: 'weapons',
    cardSubType: 'شاتگان رزمی',
    rarity: 'common',
    price: 1490,
  },
  {
    id: 'cd_com_wpn_benelli_m4',
    imagePath: 'images/weapon_benelli_m4_common_1796470533477.webp',
    name: 'شاتگان رزمی Benelli M4',
    cardCategory: 'weapons',
    cardSubType: 'شاتگان رزمی',
    rarity: 'common',
    price: 1560,
  },
  {
    id: 'cd_com_wpn_rpg7',
    imagePath: 'images/weapon_rpg7_common_1796470532464.webp',
    name: 'راکت‌انداز ضدزره RPG-7',
    cardCategory: 'weapons',
    cardSubType: 'ضدزره پیاده',
    rarity: 'common',
    price: 1440,
  },
  {
    id: 'cd_com_wpn_rpg29',
    imagePath: 'images/weapon_rpg29_common_1796470532142.webp',
    name: 'راکت‌انداز ضدزره RPG-29 وامپایر',
    cardCategory: 'weapons',
    cardSubType: 'ضدزره پیاده',
    rarity: 'common',
    price: 1580,
  },
  {
    id: 'cd_com_wpn_dehlavieh',
    imagePath: 'images/weapon_dehlavieh_common_1796470533819.webp',
    name: 'سامانه ضدزره دهلاویه',
    cardCategory: 'weapons',
    cardSubType: 'ضدزره پیاده',
    rarity: 'common',
    price: 1650,
  },
  {
    id: 'cd_com_wpn_sayyad2',
    imagePath: 'images/weapon_sayyad2_common_1796471055790.webp',
    name: 'تک‌تیرانداز صیاد ۲ (AM-50)',
    cardCategory: 'weapons',
    cardSubType: 'تک‌تیرانداز و دقیق',
    rarity: 'common',
    price: 1640,
  },
  {
    id: 'cd_com_wpn_nakhjir',
    imagePath: 'images/weapon_nakhjir_common_1796471056058.webp',
    name: 'تک‌تیرانداز نخجیر (SVD بومی)',
    cardCategory: 'weapons',
    cardSubType: 'تک‌تیرانداز و دقیق',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_wpn_m249_saw',
    imagePath: 'images/weapon_m249_saw_common_1796471055788.webp',
    name: 'تیربار سبک M249 SAW',
    cardCategory: 'weapons',
    cardSubType: 'تیربار و پشتیبانی',
    rarity: 'common',
    price: 1600,
  },

  // 6) جنگنده‌ها (6)
  {
    id: 'cd_com_ftr_mig35',
    imagePath: 'images/fighter_mig35_common_1796419067785.webp',
    name: 'جنگنده میگ MiG-35',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_ftr_j11',
    imagePath: 'images/fighter_j11_common_1796419068043.webp',
    name: 'جنگنده چنگدو J-11',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1500,
  },
  {
    id: 'cd_com_ftr_j15',
    imagePath: 'images/fighter_j15_common_1796419104104.webp',
    name: 'جنگنده شنیانگ J-15',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_ftr_jf17',
    imagePath: 'images/fighter_jf17_common_1796419105166.webp',
    name: 'جنگنده جی‌اف-۱۷ تاندر',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_ftr_tejas',
    imagePath: 'images/fighter_tejas_common_1796419106203.webp',
    name: 'جنگنده HAL Tejas',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1400,
  },
  {
    id: 'cd_com_ftr_mig23',
    imagePath: 'images/fighter_mig23_common_1796419107100.webp',
    name: 'جنگنده میگ MiG-23',
    cardCategory: 'fighters',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_ftr_su24',
    imagePath: 'images/fighter_su24_common_1796461717358.webp',
    name: 'جنگنده سوخو Su-24 فنسر',
    cardCategory: 'fighters',
    cardSubType: 'بمب‌افکن تاکتیکی',
    rarity: 'common',
    price: 1580,
  },
  {
    id: 'cd_com_ftr_su25',
    imagePath: 'images/fighter_su25_common_1796463611736.webp',
    name: 'جنگنده سوخو Su-25 فراق‌فوت',
    cardCategory: 'fighters',
    cardSubType: 'پشتیبانی نزدیک',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_ftr_su22',
    imagePath: 'images/fighter_su22_common_1796463611796.webp',
    name: 'جنگنده سوخو Su-22',
    cardCategory: 'fighters',
    cardSubType: 'تهاجمی بال‌متغیر',
    rarity: 'common',
    price: 1360,
  },
  {
    id: 'cd_com_ftr_f5e',
    imagePath: 'images/fighter_f5e_common_1796463612159.webp',
    name: 'جنگنده F-5E تایگر',
    cardCategory: 'fighters',
    cardSubType: 'رهگیر سبک',
    rarity: 'common',
    price: 1420,
  },
  {
    id: 'cd_com_ftr_saeqeh',
    imagePath: 'images/fighter_saeqeh_final_common_1796483400001.webp',
    name: 'جنگنده بومی صاعقه',
    cardCategory: 'fighters',
    cardSubType: 'بومی دوکیله',
    rarity: 'common',
    price: 1540,
  },
  {
    id: 'cd_com_ftr_mirage_f1',
    imagePath: 'images/fighter_mirage_f1_common_1796463614801.webp',
    name: 'جنگنده میراژ F1',
    cardCategory: 'fighters',
    cardSubType: 'رهگیر چندمنظوره',
    rarity: 'common',
    price: 1440,
  },
  {
    id: 'cd_com_ftr_f7',
    imagePath: 'images/fighter_f7_common_1796463832000.webp',
    name: 'جنگنده چنگدو F-7',
    cardCategory: 'fighters',
    cardSubType: 'رهگیر دلتای سبک',
    rarity: 'common',
    price: 1340,
  },
  {
    id: 'cd_com_ftr_mig21',
    imagePath: 'images/fighter_mig21_common_1796463615019.webp',
    name: 'جنگنده میگ MiG-21',
    cardCategory: 'fighters',
    cardSubType: 'رهگیر کلاسیک',
    rarity: 'common',
    price: 1320,
  },
  {
    id: 'cd_com_ftr_l15',
    imagePath: 'images/fighter_l15_common_1796463833254.webp',
    name: 'جنگنده سبک Hongdu L-15',
    cardCategory: 'fighters',
    cardSubType: 'آموزشی-رزمی',
    rarity: 'common',
    price: 1460,
  },

  // 7) بالگردها (5)
  {
    id: 'cd_com_hlc_mi17',
    imagePath: 'images/heli_mi17_common_1796419108223.webp',
    name: 'بالگرد میل Mi-17',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری تاکتیکی',
    rarity: 'common',
    price: 1450,
  },
  {
    id: 'cd_com_hlc_mi8',
    imagePath: 'images/heli_mi8_common_1796419108472.webp',
    name: 'بالگرد میل Mi-8',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری تاکتیکی',
    rarity: 'common',
    price: 1350,
  },
  {
    id: 'cd_com_hlc_shahed285',
    imagePath: 'images/heli_shahed_common_1796460689283.webp',
    name: 'بالگرد سبک تهاجمی شاهد ۲۸۵',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی سبک',
    rarity: 'common',
    price: 1520,
  },
  {
    id: 'cd_com_hlc_saba248',
    imagePath: 'images/heli_saba_common_1796460689911.webp',
    name: 'بالگرد دوموتوره صبا ۲۴۸',
    cardCategory: 'helicopters',
    cardSubType: 'چندمنظوره',
    rarity: 'common',
    price: 1480,
  },
  {
    id: 'cd_com_hlc_bell214',
    imagePath: 'images/heli_bell_common_1796460691371.webp',
    name: 'بالگرد بل ۲۱۴ هوانیروز',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری تاکتیکی',
    rarity: 'common',
    price: 1550,
  },
  {
    id: 'cd_com_hlc_shahed278',
    imagePath: 'images/heli_shahed278_common_1796461048962.webp',
    name: 'بالگرد شاهد ۲۷۸',
    cardCategory: 'helicopters',
    cardSubType: 'شناسایی و سبک',
    rarity: 'common',
    price: 1420,
  },
  {
    id: 'cd_com_hlc_bell206',
    imagePath: 'images/heli_bell206_common_1796461049800.webp',
    name: 'بالگرد بل ۲۰۶ جت‌رنجر',
    cardCategory: 'helicopters',
    cardSubType: 'آموزشی و چندمنظوره',
    rarity: 'common',
    price: 1380,
  },
  {
    id: 'cd_com_hlc_rh53d',
    imagePath: 'images/heli_rh53d_common_1796461050503.webp',
    name: 'بالگرد سیکورسکی RH-53D سی‌استالیون',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری سنگین دریایی',
    rarity: 'common',
    price: 1620,
  },
  {
    id: 'cd_com_hlc_z19',
    imagePath: 'images/heli_harbin_z19_common_1796463833977.webp',
    name: 'بالگرد هاربین Z-19',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی و شناسایی',
    rarity: 'common',
    price: 1580,
  },
];

const RARE_CARD_SPECS: RawCardSpec[] = [
  // 1) شخصیت‌ها و شهدا (19)
  {
    id: 'cd_rare_char_hasan_bagheri',
    imagePath: 'images/hasan_bagheri_rare_1796394423135.webp',
    name: 'شهید حسن باقری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 2850,
  },
  {
    id: 'cd_rare_char_hemmat',
    imagePath: 'cards/rare/shahid-ebrahim-hemmat.webp',
    name: 'شهید محمدابراهیم همت',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_char_mehdi_zeinoddin',
    imagePath: 'images/shahid_mehdi_zeinoddin_ref_1796387762033.webp',
    name: 'شهید مهدی زین‌الدین',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 2980,
  },
  {
    id: 'cd_rare_char_bakeri',
    imagePath: 'cards/rare/shahid-mehdi-bakeri.webp',
    name: 'شهید مهدی باکری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3000,
  },
  {
    id: 'cd_rare_char_abbas_babaei',
    imagePath: 'images/shahid_abbas_babaei_ref_1796387762359.webp',
    name: 'شهید عباس بابایی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3050,
  },
  {
    id: 'cd_rare_char_hossein_kharrazi',
    imagePath: 'images/shahid_hossein_kharrazi_1796391189352.webp',
    name: 'شهید حسین خرازی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3020,
  },
  {
    id: 'cd_rare_char_mohammad_boroujerdi',
    imagePath: 'images/shahid_mohammad_boroujerdi_1796391153963.webp',
    name: 'شهید محمد بروجردی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3080,
  },
  {
    id: 'cd_rare_char_sayyad',
    imagePath: 'images/sayyad_shirazi_rare_1796394426706.webp',
    name: 'شهید صیاد شیرازی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3100,
  },
  {
    id: 'cd_rare_char_ahmadi_roshan',
    imagePath: 'images/ahmadi_roshan_rare_1796394426388.webp',
    name: 'شهید مصطفی احمدی روشن',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3150,
  },
  {
    id: 'cd_rare_char_mughniyeh',
    imagePath: 'cards/rare/shahid-imad-mughniyeh.webp',
    name: 'شهید عماد مغنیه',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3250,
  },
  {
    id: 'cd_rare_char_muhandis',
    imagePath: 'cards/rare/shahid-abu-mahdi-al-muhandis.webp',
    name: 'شهید مهدی المهندس',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3350,
  },
  {
    id: 'cd_rare_char_safieddine',
    imagePath: 'cards/rare/shahid-hashem-safieddine.webp',
    name: 'شهید سید هاشم صفی‌الدین',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3400,
  },
  {
    id: 'cd_rare_char_sinwar',
    imagePath: 'cards/rare/shahid-yahya-sinwar.webp',
    name: 'شهید یحیی سنوار',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3500,
  },
  {
    id: 'cd_rare_char_hajizadeh',
    imagePath: 'cards/rare/shahid-amirali-hajizadeh.webp',
    name: 'شهید امیرعلی حاجی‌زاده',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3600,
  },
  {
    id: 'cd_rare_char_mohammad_bagheri',
    imagePath: 'images/mohammad_bagheri_rare_1796394431951.webp',
    name: 'شهید محمد باقری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3700,
  },
  {
    id: 'cd_rare_char_salami',
    imagePath: 'images/hossein_salami_rare_1796394432288.webp',
    name: 'شهید حسین سلامی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3800,
  },
  {
    id: 'cd_rare_char_mohammad_jahanara',
    imagePath: 'images/shahid_mohammad_jahanara_1796391650854.webp',
    name: 'شهید محمد جهان‌آرا',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3120,
  },
  {
    id: 'cd_rare_char_aliakbar_shiroudi',
    imagePath: 'images/shahid_aliakbar_shiroudi_1796391653041.webp',
    name: 'شهید علی‌اکبر شیرودی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3180,
  },
  {
    id: 'cd_rare_char_mohsen_fakhrizadeh',
    imagePath: 'images/shahid_mohsen_fakhrizadeh_1796391654634.webp',
    name: 'شهید محسن فخری‌زاده',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3220,
  },
  {
    id: 'cd_rare_char_nasirzadeh',
    imagePath: 'images/char_nasirzadeh_rare_1796477608070.webp',
    name: 'شهید سرتیپ عزیز نصیرزاده',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3650,
  },
  {
    id: 'cd_rare_char_zahedi',
    imagePath: 'images/char_zahedi_rare_1796477611760.webp',
    name: 'شهید محمدرضا زاهدی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3600,
  },
  {
    id: 'cd_rare_char_fuad_shukr',
    imagePath: 'images/char_shukr_rare_1796477614612.webp',
    name: 'شهید فؤاد شکر',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3550,
  },
  {
    id: 'cd_rare_char_ibrahim_aqil',
    imagePath: 'images/char_aqil_rare_1796477617120.webp',
    name: 'شهید ابراهیم عقیل',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3520,
  },
  {
    id: 'cd_rare_char_mohammad_deif',
    imagePath: 'images/char_deif_rare_1796477617451.webp',
    name: 'شهید محمد ضیف',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3580,
  },
  {
    id: 'cd_rare_char_mahmoud_bagheri',
    imagePath: 'images/char_mbagheri_rare_1796478153655.webp',
    name: 'شهید محمود باقری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3480,
  },
  {
    id: 'cd_rare_char_fereydoon_abbasi',
    imagePath: 'images/char_abbasi_rare_1796478151908.webp',
    name: 'شهید فریدون عباسی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3450,
  },
  {
    id: 'cd_rare_char_tehranchi',
    imagePath: 'images/char_tehranchi_rare_1796478155549.webp',
    name: 'شهید محمدمهدی طهرانچی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3420,
  },
  {
    id: 'cd_rare_char_shahriari',
    imagePath: 'images/char_shahriari_rare_1796478157915.webp',
    name: 'شهید مجید شهریاری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3460,
  },
  {
    id: 'cd_rare_char_rezaeinejad',
    imagePath: 'images/char_rezaeinejad_rare_1796478162331.webp',
    name: 'شهید داریوش رضایی‌نژاد',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3400,
  },
  {
    id: 'cd_rare_char_keshvari',
    imagePath: 'images/char_keshvari_rare_1796478163183.webp',
    name: 'شهید احمد کشوری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3500,
  },
  {
    id: 'cd_rare_char_fakoori',
    imagePath: 'images/char_fakoori_rare_1796478644812.webp',
    name: 'شهید جواد فکوری',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3520,
  },

  // 2) ارگان‌های نظامی (5)
  {
    id: 'cd_rare_org_ansarallah',
    imagePath: 'cards/rare/ansarallah.webp',
    name: 'انصارالله یمن',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 3100,
  },
  {
    id: 'cd_rare_org_quds',
    imagePath: 'cards/rare/irgc-quds-force.webp',
    name: 'نیروی قدس سپاه',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 3350,
  },
  {
    id: 'cd_rare_org_aerospace',
    imagePath: 'cards/rare/irgc-aerospace-force.webp',
    name: 'نیروی هوافضای سپاه',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 3550,
  },
  {
    id: 'cd_epic_org_ground',
    imagePath: 'images/irgc_ground_epic_1796395675968.webp',
    name: 'نیروی زمینی سپاه',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 3450,
  },
  {
    id: 'cd_epic_org_basij',
    imagePath: 'images/basij_epic_clean_1796395789990.webp',
    name: 'بسیج',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 3250,
  },
  {
    id: 'cd_rare_org_irgc_navy',
    imagePath: 'images/irgc_navy_rare_1796396165272.webp',
    name: 'نیروی دریایی سپاه',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 2900,
  },
  {
    id: 'cd_rare_org_army_navy',
    imagePath: 'images/army_navy_rare_1796396168502.webp',
    name: 'نیروی دریایی ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_org_army_airforce',
    imagePath: 'images/army_airforce_rare_1796396177966.webp',
    name: 'نیروی هوایی ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3000,
  },
  {
    id: 'cd_rare_org_hashd_shaabi',
    imagePath: 'images/hashd_shaabi_rare_1796396167224.webp',
    name: 'حشد الشعبی عراق',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3050,
  },
  {
    id: 'cd_rare_org_kataib_hezbollah',
    imagePath: 'images/kataib_hezbollah_rare_1796396168285.webp',
    name: 'کتائب حزب‌الله عراق',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3100,
  },
  {
    id: 'cd_rare_org_nezaja',
    imagePath: 'images/org_nezaja_rare_1796475080361.webp',
    name: 'نیروی زمینی ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3050,
  },
  {
    id: 'cd_rare_org_padaja',
    imagePath: 'images/org_padaja_rare_1796475469657.webp',
    name: 'نیروی پدافند هوایی ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3000,
  },
  {
    id: 'cd_rare_org_faraja',
    imagePath: 'images/org_faraja_rare_1796475475075.webp',
    name: 'فرماندهی انتظامی (فراجا)',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_org_havanirooz',
    imagePath: 'images/org_havanirooz_rare_1796475479468.webp',
    name: 'هوانیروز ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 2920,
  },
  {
    id: 'cd_rare_org_airborne55',
    imagePath: 'images/org_airborne55_rare_1796475486522.webp',
    name: 'تیپ ۵۵ هوابرد ارتش',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 2880,
  },
  {
    id: 'cd_rare_org_qassam',
    imagePath: 'images/org_qassam_rare_1796475600002.webp',
    name: 'گردان‌های شهید عزالدین القسام',
    cardCategory: 'organizations',
    rarity: 'rare',
    price: 3100,
  },

  // 3) موشک‌ها (20)
  {
    id: 'cd_rare_msl_ghadr',
    imagePath: 'images/missile_ghadr_v2_rare_1796469173083.webp',
    name: 'موشک بالستیک قدر',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2600,
  },
  {
    id: 'cd_rare_msl_emad',
    imagePath: 'cards/rare/missile-emad.webp',
    name: 'موشک بالستیک عماد',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 2750,
  },
  {
    id: 'cd_rare_msl_kowsar',
    imagePath: 'images/missile_kowsar_cruise_1796386904732.webp',
    name: 'موشک کروز ضدکشتی کوثر',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2850,
  },
  {
    id: 'cd_rare_msl_kheibarshekan',
    imagePath: 'cards/rare/missile-kheibar-shekan.webp',
    name: 'موشک بالستیک خیبرشکن',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 2950,
  },
  {
    id: 'cd_rare_msl_fattah1',
    imagePath: 'images/missile_fattah_1_legendary_1796402369249.webp',
    name: 'موشک هایپرسونیک فتاح ۱',
    cardCategory: 'missiles',
    rarity: 'legendary',
    price: 3150,
  },
  {
    id: 'cd_rare_msl_df17',
    imagePath: 'cards/rare/missile-df-17.webp',
    name: 'موشک هایپرسونیک DF-17',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 3300,
  },
  {
    id: 'cd_epic_msl_haj_qasem',
    imagePath: 'images/missile_haj_qasem_v2_epic_1796469172411.webp',
    name: 'موشک بالستیک حاج قاسم',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 5400,
  },
  {
    id: 'cd_rare_msl_qiam',
    imagePath: 'images/missile_qiam_rare_1796402371864.webp',
    name: 'موشک بالستیک قیام',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2500,
  },
  {
    id: 'cd_rare_msl_hoveizeh',
    imagePath: 'images/missile_hoveizeh_rare_1796402371988.webp',
    name: 'موشک کروز هویزه',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2700,
  },
  {
    id: 'cd_epic_msl_dezful',
    imagePath: 'images/missile_dezful_epic_1796402970785.webp',
    name: 'موشک بالستیک دزفول',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 5550,
  },
  {
    id: 'cd_rare_msl_fateh110',
    imagePath: 'images/missile_fateh110_v2_rare_1796469173871.webp',
    name: 'موشک بالستیک فاتح ۱۱۰',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2450,
  },
  {
    id: 'cd_rare_msl_zolfaghar',
    imagePath: 'images/missile_zolfaghar_v2_rare_1796469190987.webp',
    name: 'موشک بالستیک ذوالفقار',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2650,
  },
  {
    id: 'cd_epic_msl_qasem_basir',
    imagePath: 'images/missile_qasem_basir_v2_epic_1796466476238.webp',
    name: 'موشک بالستیک نقطه‌زن قاسم بصیر',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 5600,
  },
  {
    id: 'cd_epic_msl_paveh',
    imagePath: 'images/missile_paveh_v2_epic_1796466475182.webp',
    name: 'موشک کروز دوربرد پاوه',
    cardCategory: 'missiles',
    rarity: 'epic',
    price: 5450,
  },
  {
    id: 'cd_rare_msl_rezvan',
    imagePath: 'images/missile_rezvan_v2_rare_1796466486466.webp',
    name: 'موشک بالستیک رضوان',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2750,
  },
  {
    id: 'cd_rare_msl_jihad',
    imagePath: 'images/missile_jihad_v2_rare_1796466478414.webp',
    name: 'موشک بالستیک جهاد',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2800,
  },
  {
    id: 'cd_rare_msl_zircon',
    imagePath: 'images/missile_zircon_rare_1796463129525.webp',
    name: 'موشک هایپرسونیک دریایی زیرکان (3M22 Zircon)',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_msl_iskander_m',
    imagePath: 'images/missile_iskander_m_v2_rare_1796467385690.webp',
    name: 'موشک بالستیک اسکندر-M',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2900,
  },
  {
    id: 'cd_rare_msl_sayyad4b',
    imagePath: 'images/missile_sayyad4b_v2_rare_1796466479521.webp',
    name: 'موشک پدافندی صیاد ۴B (باور ۳۷۳)',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2780,
  },
  {
    id: 'cd_rare_msl_zolfaghar_basir',
    imagePath: 'images/missile_zolfaghar_basir_v2_rare_1796466480603.webp',
    name: 'موشک بالستیک ضدکشتی ذوالفقار بصیر',
    cardCategory: 'missiles',
    rarity: 'rare',
    price: 2820,
  },

  // 4) پهپادها (10)
  {
    id: 'cd_rare_drn_ch5',
    imagePath: 'images/drone_ch5_rare_1796406432775.webp',
    name: 'پهپاد CH-5 Rainbow',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2100,
  },
  {
    id: 'cd_rare_drn_mohajer10',
    imagePath: 'cards/rare/drone-mohajer-10.webp',
    name: 'پهپاد مهاجر ۱۰',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 2250,
  },
  {
    id: 'cd_rare_drn_shahed129',
    imagePath: 'images/drone_shahed_129_rare_1796406431639.webp',
    name: 'پهپاد شاهد ۱۲۹',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2400,
  },
  {
    id: 'cd_rare_drn_fotros',
    imagePath: 'images/drone_fotros_rare_1796406431968.webp',
    name: 'پهپاد فطرس',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2550,
  },
  {
    id: 'cd_rare_drn_shahed191',
    imagePath: 'images/drone_shahed_191_rare_1796406429766.webp',
    name: 'پهپاد شاهد ۱۹۱',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2450,
  },
  {
    id: 'cd_rare_drn_raad3',
    imagePath: 'images/drone_raad_3_rare_1796406431388.webp',
    name: 'پهپاد پرسه‌زن رعد ۳',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2350,
  },
  {
    id: 'cd_rare_drn_kaman22',
    imagePath: 'images/drone_kaman22_rare_1796471939397.webp',
    name: 'پهپاد کمان ۲۲',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2650,
  },
  {
    id: 'cd_rare_drn_arash2',
    imagePath: 'images/drone_arash2_rare_1796471943514.webp',
    name: 'پهپاد آرش ۲',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2500,
  },
  {
    id: 'cd_rare_drn_bayraktar_tb2',
    imagePath: 'images/drone_bayraktar_tb2_rare_1796471943330.webp',
    name: 'پهپاد Bayraktar TB2',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2450,
  },
  {
    id: 'cd_rare_drn_shahed107',
    imagePath: 'images/drone_shahed107_rare_1796471943170.webp',
    name: 'پهپاد شاهد ۱۰۷',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2400,
  },
  {
    id: 'cd_rare_drn_kaman12',
    imagePath: 'images/drone_kaman12_rare_1796474123560.webp',
    name: 'پهپاد کمان ۱۲',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2480,
  },
  {
    id: 'cd_rare_drn_ababil5',
    imagePath: 'images/drone_ababil5_rare_1796474131464.webp',
    name: 'پهپاد ابابیل ۵',
    cardCategory: 'drones',
    rarity: 'rare',
    price: 2600,
  },
  {
    id: 'cd_rare_drn_akinci',
    imagePath: 'cards/rare/drone-bayraktar-akinci.webp',
    name: 'پهپاد Bayraktar Akıncı',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 2700,
  },
  {
    id: 'cd_epic_drn_karrar',
    imagePath: 'images/drone_karrar_epic_1796405834347.webp',
    name: 'پهپاد کرار',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 5300,
  },
  {
    id: 'cd_epic_drn_ababil3',
    imagePath: 'images/drone_ababil_3_epic_1796405840443.webp',
    name: 'پهپاد ابابیل ۳',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 5150,
  },
  {
    id: 'cd_epic_drn_aksungur',
    imagePath: 'images/drone_aksungur_epic_1796416106541.webp',
    name: 'پهپاد آکسونگور',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 5450,
  },
  {
    id: 'cd_epic_drn_zala_lancet',
    imagePath: 'images/drone_zala_lancet_epic_1796416466294.webp',
    name: 'پهپاد ZALA Lancet',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 5250,
  },
  {
    id: 'cd_epic_drn_wing_loong_2',
    imagePath: 'images/drone_wing_loong_2_epic_1796416467289.webp',
    name: 'پهپاد Chengdu Wing Loong II (GJ-2)',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 5600,
  },

  // 5) اسلحه‌ها (24 — deduplicated)
  {
    id: 'cd_rare_wpn_famas',
    imagePath: 'cards/rare/weapon-famas-blue.webp',
    name: 'FAMAS',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 1600,
  },
  {
    id: 'cd_rare_wpn_mpt76',
    imagePath: 'cards/rare/weapon-mpt-76-silver.webp',
    name: 'MPT-76',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 1680,
  },
  {
    id: 'cd_rare_wpn_arx160',
    imagePath: 'cards/rare/weapon-beretta-arx160-silver.webp',
    name: 'Beretta ARX160',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 1760,
  },
  {
    id: 'cd_rare_wpn_g36',
    imagePath: 'cards/rare/weapon-hk-g36.webp',
    name: 'G36',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 1840,
  },
  {
    id: 'cd_rare_wpn_sig550',
    imagePath: 'cards/rare/weapon-sig-sg-550.webp',
    name: 'SIG SG 550',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 1920,
  },
  {
    id: 'cd_rare_wpn_ak12',
    imagePath: 'cards/rare/weapon-ak-12.webp',
    name: 'AK-12',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 2000,
  },
  {
    id: 'cd_rare_wpn_czbren2',
    imagePath: 'cards/rare/weapon-cz-bren-2-silver.webp',
    name: 'CZ Bren 2',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2100,
  },
  {
    id: 'cd_rare_wpn_svd',
    imagePath: 'cards/rare/weapon-svd-dragunov.webp',
    name: 'SVD Dragunov',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2250,
  },
  {
    id: 'cd_epic_wpn_an94',
    imagePath: 'images/weapon_an94_epic_1796417730084.webp',
    name: 'AN-94',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 5300,
  },
  {
    id: 'cd_epic_wpn_steyr_aug',
    imagePath: 'images/weapon_steyr_aug_v2_epic_1796482953710.webp',
    name: 'Steyr AUG',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 5450,
  },
  {
    id: 'cd_rare_wpn_ak103',
    imagePath: 'images/weapon_ak103_rare_1796417732955.webp',
    name: 'AK-103',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2650,
  },
  {
    id: 'cd_rare_wpn_ak74m',
    imagePath: 'images/weapon_ak74m_rare_1796417732827.webp',
    name: 'AK-74M',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2700,
  },
  {
    id: 'cd_rare_wpn_aek971',
    imagePath: 'images/weapon_aek971_rare_1796417734672.webp',
    name: 'AEK-971',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2750,
  },
  {
    id: 'cd_rare_wpn_as_val',
    imagePath: 'images/weapon_as_val_rare_1796417735350.webp',
    name: 'AS Val',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2850,
  },
  {
    id: 'cd_rare_wpn_vss_vintorez',
    imagePath: 'images/weapon_vss_vintorez_rare_1796417831548.webp',
    name: 'VSS Vintorez',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2900,
  },
  {
    id: 'cd_rare_wpn_g3',
    imagePath: 'images/weapon_g3_rare_1796417832285.webp',
    name: 'G3',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2780,
  },
  {
    id: 'cd_rare_wpn_fn_fal',
    imagePath: 'images/weapon_fn_fal_rare_1796417928972.webp',
    name: 'FN FAL',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2820,
  },
  {
    id: 'cd_rare_wpn_qbz95',
    imagePath: 'images/weapon_qbz95_rare_1796417834004.webp',
    name: 'QBZ-95',
    cardCategory: 'weapons',
    rarity: 'rare',
    price: 2720,
  },
  {
    id: 'cd_epic_wpn_baher',
    imagePath: 'images/weapon_baher_epic_1796469557616.webp',
    name: 'تک‌تیرانداز سنگین ۲۳ م‌م باهر',
    cardCategory: 'weapons',
    cardSubType: 'تک‌تیرانداز سنگین و دقیق',
    rarity: 'epic',
    price: 5750,
  },
  {
    id: 'cd_rare_wpn_masaf',
    imagePath: 'images/weapon_masaf_rare_1796469558612.webp',
    name: 'تفنگ هجومی بومی مصاف (Masaf)',
    cardCategory: 'weapons',
    cardSubType: 'نبرد و تخصصی',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_wpn_shaher',
    imagePath: 'images/weapon_shaher_rare_1796469558906.webp',
    name: 'تک‌تیرانداز ۱۴.۵ م‌م شاهر',
    cardCategory: 'weapons',
    cardSubType: 'تک‌تیرانداز و دقیق',
    rarity: 'rare',
    price: 2880,
  },
  {
    id: 'cd_rare_wpn_arash',
    imagePath: 'images/weapon_arash_rare_1796469561511.webp',
    name: 'تک‌تیرانداز ۲۰ م‌م آرش',
    cardCategory: 'weapons',
    cardSubType: 'تک‌تیرانداز و دقیق',
    rarity: 'rare',
    price: 2920,
  },
  {
    id: 'cd_rare_wpn_khaybar_kh2002',
    imagePath: 'images/weapon_khaybar_kh2002_rare_1796469560974.webp',
    name: 'سلاح بولپاپ خیبر KH-2002',
    cardCategory: 'weapons',
    cardSubType: 'نبرد و تخصصی',
    rarity: 'rare',
    price: 2780,
  },
  {
    id: 'cd_rare_wpn_mp5',
    imagePath: 'images/weapon_mp5_rare_1796469562241.webp',
    name: 'مسلسل دستی HK MP5',
    cardCategory: 'weapons',
    cardSubType: 'مسلسل دستی (SMG)',
    rarity: 'rare',
    price: 2800,
  },

  // 6) جنگنده‌ها (11)
  {
    id: 'cd_rare_ftr_j10c',
    imagePath: 'cards/rare/fighter-chengdu-j-10c.webp',
    name: 'جنگنده چنگدو J-10C',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 5400,
  },
  {
    id: 'cd_rare_ftr_j16',
    imagePath: 'cards/rare/fighter-chengdu-j-16.webp',
    name: 'جنگنده چنگدو J-16',
    cardCategory: 'fighters',
    rarity: 'rare',
    price: 2750,
  },
  {
    id: 'cd_rare_ftr_su30sm',
    imagePath: 'cards/rare/fighter-sukhoi-su-30sm.webp',
    name: 'جنگنده سوخو Su-30',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 5800,
  },
  {
    id: 'cd_rare_ftr_su35s',
    imagePath: 'images/fighter_su35_legendary_1796418971096.webp',
    name: 'جنگنده سوخو Su-35',
    cardCategory: 'fighters',
    rarity: 'legendary',
    price: 12800,
  },
  {
    id: 'cd_epic_ftr_mig31',
    imagePath: 'images/fighter_mig31_epic_1796419024602.webp',
    name: 'جنگنده میگ MiG-31',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 5600,
  },
  {
    id: 'cd_epic_ftr_typhoon',
    imagePath: 'images/fighter_typhoon_epic_1796419025661.webp',
    name: 'جنگنده یوروفایتر تایفون',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 5500,
  },
  {
    id: 'cd_epic_ftr_su34',
    imagePath: 'images/fighter_su34_epic_1796419026166.webp',
    name: 'جنگنده سوخو Su-34',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 5700,
  },
  {
    id: 'cd_rare_ftr_mig29',
    imagePath: 'images/fighter_mig29_rare_1796419062934.webp',
    name: 'جنگنده میگ MiG-29',
    cardCategory: 'fighters',
    rarity: 'rare',
    price: 2800,
  },
  {
    id: 'cd_rare_ftr_su27',
    imagePath: 'images/fighter_su27_rare_1796419064834.webp',
    name: 'جنگنده سوخو Su-27',
    cardCategory: 'fighters',
    rarity: 'rare',
    price: 2900,
  },
  {
    id: 'cd_rare_ftr_gripen',
    imagePath: 'images/fighter_gripen_rare_1796419065546.webp',
    name: 'جنگنده گریپن JAS 39',
    cardCategory: 'fighters',
    rarity: 'rare',
    price: 2700,
  },
  {
    id: 'cd_rare_ftr_mirage2000',
    imagePath: 'images/fighter_mirage2000_rare_1796419065537.webp',
    name: 'جنگنده میراژ ۲۰۰۰',
    cardCategory: 'fighters',
    rarity: 'rare',
    price: 2650,
  },
  {
    id: 'cd_rare_ftr_f4e',
    imagePath: 'images/fighter_f4e_rare_1796461713341.webp',
    name: 'جنگنده F-4E فانتوم ۲ نهاجا',
    cardCategory: 'fighters',
    cardSubType: 'بمب‌افکن چندمنظوره',
    rarity: 'rare',
    price: 2920,
  },
  {
    id: 'cd_rare_ftr_yak130',
    imagePath: 'images/fighter_yak130_rare_1796461713127.webp',
    name: 'جنگنده یاکولف Yak-130',
    cardCategory: 'fighters',
    cardSubType: 'آموزشی-رزمی پیشرفته',
    rarity: 'rare',
    price: 2780,
  },
  {
    id: 'cd_rare_ftr_mig25',
    imagePath: 'images/fighter_mig25_rare_1796461713351.webp',
    name: 'جنگنده میگ MiG-25 فاکس‌بت',
    cardCategory: 'fighters',
    cardSubType: 'رهگیر مافوق‌سرعت',
    rarity: 'rare',
    price: 2880,
  },
  {
    id: 'cd_rare_ftr_kaan',
    imagePath: 'images/fighter_kaan_rare_1796461715706.webp',
    name: 'جنگنده نسل پنجم TAI KAAN',
    cardCategory: 'fighters',
    cardSubType: 'نسل پنجم رادارگریز',
    rarity: 'rare',
    price: 2980,
  },

  // 7) بالگردها (5)
  {
    id: 'cd_rare_hlc_prachand',
    imagePath: 'images/heli_prachand_rare_1796460692178.webp',
    name: 'بالگرد HAL Prachand',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی سبک',
    rarity: 'rare',
    price: 2450,
  },
  {
    id: 'cd_rare_hlc_mi35m',
    imagePath: 'images/heli_mi35m_rare_1796460692118.webp',
    name: 'بالگرد میل Mi-35M',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی و پشتیبانی',
    rarity: 'rare',
    price: 2700,
  },
  {
    id: 'cd_epic_hlc_mi26',
    imagePath: 'images/heli_mi26_epic_1796424802067.webp',
    name: 'بالگرد ترابری سنگین میل Mi-26',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری سنگین',
    rarity: 'epic',
    price: 5600,
  },
  {
    id: 'cd_rare_hlc_toufan2',
    imagePath: 'images/heli_toufan2_v3_rare_1796483000002.webp',
    name: 'بالگرد تهاجمی طوفان ۲',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی سنگین',
    rarity: 'rare',
    price: 2850,
  },
  {
    id: 'cd_rare_hlc_chinook',
    imagePath: 'images/heli_chinook_rare_1796424805278.webp',
    name: 'بالگرد ترابری شینوک CH-47C',
    cardCategory: 'helicopters',
    cardSubType: 'ترابری سنگین',
    rarity: 'rare',
    price: 2950,
  },
  {
    id: 'cd_rare_hlc_ah1j',
    imagePath: 'images/heli_ah1j_v2_rare_1796482935905.webp',
    name: 'بالگرد AH-1J سوپرکبرا هوانیروز',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی سنگین',
    rarity: 'rare',
    price: 2900,
  },
  {
    id: 'cd_rare_hlc_mi24',
    imagePath: 'images/heli_mi24_v3_rare_1796483000001.webp',
    name: 'بالگرد میل Mi-24 هایند',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی و پشتیبانی',
    rarity: 'rare',
    price: 2780,
  },
  {
    id: 'cd_rare_hlc_t129',
    imagePath: 'images/heli_t129_v2_rare_1796482943405.webp',
    name: 'بالگرد تهاجمی T129 ATAK',
    cardCategory: 'helicopters',
    cardSubType: 'تهاجمی تاکتیکی',
    rarity: 'rare',
    price: 2820,
  },
];

const LEGENDARY_CARD_SPECS: RawCardSpec[] = [
  // 1) شخصیت‌ها و شهدا (13)
  {
    id: 'cd_leg_char_chamran',
    imagePath: 'cards/legendary/shahid-mostafa-chamran.webp',
    name: 'شهید مصطفی چمران',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 15500,
  },
  {
    id: 'cd_leg_char_avini',
    imagePath: 'images/morteza_avini_rare_1796394433564.webp',
    name: 'شهید سید مرتضی آوینی',
    cardCategory: 'characters',
    rarity: 'rare',
    price: 3200,
  },
  {
    id: 'cd_leg_char_motahhari',
    imagePath: 'cards/legendary/shahid-morteza-motahhari.webp',
    name: 'شهید مرتضی مطهری',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 16800,
  },
  {
    id: 'cd_leg_char_beheshti',
    imagePath: 'cards/legendary/shahid-mohammad-hossein-beheshti.webp',
    name: 'شهید سید محمدحسین بهشتی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 17500,
  },
  {
    id: 'cd_leg_char_abbas_mousavi',
    imagePath: 'images/shahid_abbas_mousavi_1796390740715.webp',
    name: 'شهید سید عباس موسوی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 17900,
  },
  {
    id: 'cd_leg_char_baqir_sadr',
    imagePath: 'images/shahid_mohammad_baqir_sadr_1796390441073.webp',
    name: 'شهید سید محمدباقر صدر',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 18100,
  },
  {
    id: 'cd_leg_char_tehrani_moghaddam',
    imagePath: 'images/shahid_hasan_tehrani_moghaddam_1796390450190.webp',
    name: 'شهید حسن طهرانی‌مقدم',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 18400,
  },
  {
    id: 'cd_leg_char_larijani',
    imagePath: 'images/shahid_larijani_epic_1796391155983.webp',
    name: 'شهید علی لاریجانی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 18000,
  },
  {
    id: 'cd_leg_char_mousavi',
    imagePath: 'images/shahid_mousavi_epic_1796391157240.webp',
    name: 'شهید سید عبدالرحیم موسوی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 18800,
  },
  {
    id: 'cd_leg_char_raisi',
    imagePath: 'cards/legendary/shahid-ebrahim-raisi.webp',
    name: 'شهید سید ابراهیم رئیسی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 19500,
  },
  {
    id: 'cd_leg_char_nasrallah',
    imagePath: 'cards/legendary/shahid-hasan-nasrallah.webp',
    name: 'شهید سید حسن نصرالله',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 20500,
  },
  {
    id: 'cd_leg_char_soleimani',
    imagePath: 'cards/legendary/shahid-qasem-soleimani.webp',
    name: 'شهید حاج قاسم سلیمانی',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 21500,
  },
  {
    id: 'cd_leg_char_khamenei',
    imagePath: 'cards/legendary/shahid-ali-khamenei.webp',
    name: 'شهید سید علی حسینی خامنه‌ای',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 22500,
  },
  {
    id: 'cd_leg_char_khomeini',
    imagePath: 'images/char_khomeini_legendary_1796477309540.webp',
    name: 'امام خمینی (ره)',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 23000,
  },
  {
    id: 'cd_leg_char_sattari',
    imagePath: 'images/char_sattari_legendary_1796477307305.webp',
    name: 'شهید منصور ستاری',
    cardCategory: 'characters',
    rarity: 'legendary',
    price: 19200,
  },
  {
    id: 'cd_epic_char_pakpour',
    imagePath: 'images/char_pakpour_epic_1796477310604.webp',
    name: 'شهید سپهبد محمد پاکپور',
    cardCategory: 'characters',
    rarity: 'epic',
    price: 6200,
  },
  {
    id: 'cd_epic_char_rashid',
    imagePath: 'images/char_rashid_epic_1796477314696.webp',
    name: 'شهید سپهبد غلامعلی رشید',
    cardCategory: 'characters',
    rarity: 'epic',
    price: 6350,
  },
  {
    id: 'cd_epic_char_tangsiri',
    imagePath: 'images/char_tangsiri_epic_1796477318504.webp',
    name: 'شهید دریابان علیرضا تنگسیری',
    cardCategory: 'characters',
    rarity: 'epic',
    price: 6150,
  },
  {
    id: 'cd_epic_char_shadmani',
    imagePath: 'images/char_shadmani_epic_1796477602900.webp',
    name: 'شهید علی شادمانی',
    cardCategory: 'characters',
    rarity: 'epic',
    price: 6100,
  },

  // 2) ارگان‌های نظامی (6)
  {
    id: 'cd_leg_org_nohed65',
    imagePath: 'images/nohed65_epic_purple_1796399323391.webp',
    name: 'تیپ ۶۵ نوهد',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 5800,
  },
  {
    id: 'cd_leg_org_saberin',
    imagePath: 'images/saberin_epic_purple_1796399325270.webp',
    name: 'نیروی ویژه صابرین سپاه',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 6000,
  },
  {
    id: 'cd_leg_org_radwan',
    imagePath: 'images/radwan_epic_purple_1796399613918.webp',
    name: 'نیروی ویژه رضوان',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 6200,
  },
  {
    id: 'cd_leg_org_hezbollah',
    imagePath: 'cards/legendary/hezbollah-lebanon.webp',
    name: 'حزب‌الله لبنان',
    cardCategory: 'organizations',
    rarity: 'legendary',
    price: 17000,
  },
  {
    id: 'cd_leg_org_artesh',
    imagePath: 'cards/legendary/islamic-republic-army.webp',
    name: 'ارتش جمهوری اسلامی ایران',
    cardCategory: 'organizations',
    rarity: 'legendary',
    price: 18000,
  },
  {
    id: 'cd_leg_org_sepah',
    imagePath: 'cards/legendary/irgc-corps.webp',
    name: 'سپاه پاسداران انقلاب اسلامی',
    cardCategory: 'organizations',
    rarity: 'legendary',
    price: 19200,
  },
  {
    id: 'cd_epic_org_vaja',
    imagePath: 'images/org_vaja_v2_epic_1796483000005.webp',
    name: 'وزارت اطلاعات',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 6300,
  },
  {
    id: 'cd_epic_org_snsf',
    imagePath: 'images/org_snsf_v3_epic_1796483100003.webp',
    name: 'نیروهای ویژه دریایی سپاه',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 6050,
  },
  {
    id: 'cd_epic_org_takavaran',
    imagePath: 'images/org_takavaran_epic_1796475079635.webp',
    name: 'فرماندهی تکاوران دریایی ارتش',
    cardCategory: 'organizations',
    rarity: 'epic',
    price: 5950,
  },
  {
    id: 'cd_leg_org_mod',
    imagePath: 'images/org_mod_v3_legendary_1796483100004.webp',
    name: 'وزارت دفاع و پشتیبانی نیروهای مسلح',
    cardCategory: 'organizations',
    rarity: 'legendary',
    price: 18600,
  },
  {
    id: 'cd_leg_org_setadkol',
    imagePath: 'images/org_setadkol_legendary_1796475063896.webp',
    name: 'ستاد کل نیروهای مسلح',
    cardCategory: 'organizations',
    rarity: 'legendary',
    price: 19800,
  },

  // 3) موشک‌ها (3)
  {
    id: 'cd_leg_msl_sejjil',
    imagePath: 'cards/legendary/missile-sejjil.webp',
    name: 'موشک سجیل',
    cardCategory: 'missiles',
    rarity: 'legendary',
    price: 12800,
  },
  {
    id: 'cd_leg_msl_khorramshahr4',
    imagePath: 'cards/legendary/missile-khorramshahr-4.webp',
    name: 'موشک خرمشهر ۴ (خیبر)',
    cardCategory: 'missiles',
    rarity: 'legendary',
    price: 14200,
  },
  {
    id: 'cd_leg_msl_fattah2',
    imagePath: 'cards/legendary/missile-fattah-2.webp',
    name: 'موشک فتاح ۲',
    cardCategory: 'missiles',
    rarity: 'legendary',
    price: 15800,
  },

  // 4) پهپادها (9)
  {
    id: 'cd_leg_drn_geran5',
    imagePath: 'images/drone_geran_5_epic_1796405833888.webp',
    name: 'پهپاد گران ۵',
    cardCategory: 'drones',
    rarity: 'epic',
    price: 8800,
  },
  {
    id: 'cd_leg_drn_shahed136',
    imagePath: 'cards/legendary/drone-shahed-136.webp',
    name: 'پهپاد انتحاری شاهد ۱۳۶',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 9600,
  },
  {
    id: 'cd_leg_drn_shahed171',
    imagePath: 'cards/legendary/drone-shahed-171.webp',
    name: 'پهپاد شاهد ۱۷۱',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 10400,
  },
  {
    id: 'cd_leg_drn_shahed238',
    imagePath: 'cards/legendary/drone-shahed-238.webp',
    name: 'پهپاد انتحاری شاهد ۲۳۸',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 11200,
  },
  {
    id: 'cd_leg_drn_shahed149',
    imagePath: 'cards/legendary/drone-shahed-149-gaza.webp',
    name: 'پهپاد شاهد ۱۴۹ (غزه)',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 12000,
  },
  {
    id: 'cd_leg_drn_shahed358',
    imagePath: 'images/drone_shahed_358_legendary_1796405831461.webp',
    name: 'پهپاد شاهد ۳۵۸',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 11800,
  },
  {
    id: 'cd_leg_drn_mohajer6',
    imagePath: 'images/drone_mohajer_6_legendary_1796406432018.webp',
    name: 'پهپاد مهاجر ۶',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 11500,
  },
  {
    id: 'cd_leg_drn_gj11_sharp_sword',
    imagePath: 'images/drone_gj11_sharp_sword_legendary_1796416464014.webp',
    name: 'پهپاد Hongdu GJ-11 Sharp Sword',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 12400,
  },
  {
    id: 'cd_leg_drn_s70_okhotnik',
    imagePath: 'images/drone_s70_okhotnik_legendary_1796416465621.webp',
    name: 'پهپاد S-70 Okhotnik-B',
    cardCategory: 'drones',
    rarity: 'legendary',
    price: 12800,
  },

  // 5) اسلحه‌ها (5)
  {
    id: 'cd_leg_wpn_qbz191',
    imagePath: 'images/weapon_qbz191_epic_1796417171970.webp',
    name: 'QBZ-191',
    cardCategory: 'weapons',
    rarity: 'epic',
    price: 6800,
  },
  {
    id: 'cd_leg_wpn_ak74u',
    imagePath: 'cards/legendary/weapon-ak-74u-blue-v3.webp',
    name: 'AK-74U',
    cardCategory: 'weapons',
    rarity: 'legendary',
    price: 7300,
  },
  {
    id: 'cd_leg_wpn_scar',
    imagePath: 'cards/legendary/weapon-fn-scar.webp',
    name: 'FN SCAR-H',
    cardCategory: 'weapons',
    rarity: 'legendary',
    price: 7800,
  },
  {
    id: 'cd_leg_wpn_hk416',
    imagePath: 'cards/legendary/weapon-hk416.webp',
    name: 'HK416',
    cardCategory: 'weapons',
    rarity: 'legendary',
    price: 8300,
  },
  {
    id: 'cd_leg_wpn_ak47',
    imagePath: 'cards/legendary/weapon-ak-47.webp',
    name: 'AK-47',
    cardCategory: 'weapons',
    rarity: 'legendary',
    price: 8900,
  },

  // 6) جنگنده‌ها (4)
  {
    id: 'cd_leg_ftr_j35',
    imagePath: 'cards/legendary/fighter-shenyang-j-35.webp',
    name: 'جنگنده Shenyang J-35',
    cardCategory: 'fighters',
    rarity: 'epic',
    price: 12500,
  },
  {
    id: 'cd_leg_ftr_j20',
    imagePath: 'cards/legendary/fighter-chengdu-j-20.webp',
    name: 'جنگنده چنگدو J-20',
    cardCategory: 'fighters',
    rarity: 'legendary',
    price: 13800,
  },
  {
    id: 'cd_leg_ftr_su57',
    imagePath: 'cards/legendary/fighter-sukhoi-su-57.webp',
    name: 'جنگنده سوخو Su-57',
    cardCategory: 'fighters',
    rarity: 'legendary',
    price: 15200,
  },
  {
    id: 'cd_leg_ftr_rafale',
    imagePath: 'images/fighter_rafale_legendary_1796419022806.webp',
    name: 'جنگنده رافال Dassault Rafale',
    cardCategory: 'fighters',
    rarity: 'legendary',
    price: 13200,
  },
  {
    id: 'cd_leg_ftr_f14a',
    imagePath: 'images/fighter_f14a_legendary_1796461711300.webp',
    name: 'گرومن F-14A تام‌کت ایرانی',
    cardCategory: 'fighters',
    cardSubType: 'برتری هوایی نهاجا',
    rarity: 'legendary',
    price: 14900,
  },

  // 7) بالگردها (3)
  {
    id: 'cd_leg_hlc_z10me',
    imagePath: 'cards/legendary/helicopter-caic-z-10me.webp',
    name: 'بالگرد CAIC Z-10ME',
    cardCategory: 'helicopters',
    rarity: 'legendary',
    price: 9800,
  },
  {
    id: 'cd_leg_hlc_mi28nm',
    imagePath: 'cards/legendary/helicopter-mil-mi-28nm-havoc.webp',
    name: 'بالگرد میل Mi-28NM',
    cardCategory: 'helicopters',
    rarity: 'legendary',
    price: 12200,
  },
  {
    id: 'cd_leg_hlc_ka52',
    imagePath: 'images/heli_ka52_epic_1796419027492.webp',
    name: 'بالگرد کاموف Ka-52',
    cardCategory: 'helicopters',
    rarity: 'epic',
    price: 5800,
  },
];

function getCardCategoryLabel(cat: CardThemeCategory): string {
  return CARD_SUBCATEGORY_META.find((c) => c.id === cat)?.label ?? 'کارت کلکسیونی';
}

const CARD_PRICE_SCALE = 0.65;

function scaleCardPrice(basePrice: number): number {
  return Math.round((basePrice * CARD_PRICE_SCALE) / 10) * 10;
}

/**
 * Logical 4-Tier Rarity Classification across the collectible card album.
 * Preserves every existing card ID for 100% backward compatibility with saved collections.
 */
const CARD_TIER_BY_ID: Record<string, 'common' | 'rare' | 'epic' | 'legendary'> = {
  // --- 1) شخصیت‌ها و شهدا (79: 12 legendary, 17 epic, 21 rare, 29 common) ---
  // افسانه‌ای (12 — چهره‌های بسیار شاخص و نمادین — طلایی)
  cd_leg_char_khomeini: 'legendary',
  cd_leg_char_khamenei: 'legendary',
  cd_leg_char_soleimani: 'legendary',
  cd_leg_char_nasrallah: 'legendary',
  cd_leg_char_chamran: 'legendary',
  cd_leg_char_beheshti: 'legendary',
  cd_leg_char_raisi: 'legendary',
  cd_leg_char_tehrani_moghaddam: 'legendary',
  cd_leg_char_sattari: 'legendary',
  cd_leg_char_baqir_sadr: 'legendary',
  cd_leg_char_abbas_mousavi: 'legendary',
  cd_leg_char_motahhari: 'legendary',
  // حماسی (17 — فرماندهان و اندیشمندان مشهور و تاریخ‌ساز — بنفش)
  cd_rare_char_mughniyeh: 'epic',
  cd_rare_char_hemmat: 'epic',
  cd_rare_char_bakeri: 'epic',
  cd_rare_char_muhandis: 'epic',
  cd_rare_char_sinwar: 'epic',
  cd_rare_char_hajizadeh: 'epic',
  cd_rare_char_abbas_babaei: 'epic',
  cd_rare_char_mehdi_zeinoddin: 'epic',
  cd_rare_char_hossein_kharrazi: 'epic',
  cd_rare_char_mohammad_boroujerdi: 'epic',
  cd_rare_char_safieddine: 'epic',
  cd_leg_char_mousavi: 'epic',
  cd_leg_char_larijani: 'epic',
  cd_epic_char_pakpour: 'epic',
  cd_epic_char_rashid: 'epic',
  cd_epic_char_tangsiri: 'epic',
  cd_epic_char_shadmani: 'epic',
  // کمیاب (21 — فرماندهان ارشد و چهره‌های برجسته — آبی)
  cd_rare_char_sayyad: 'rare',
  cd_rare_char_hasan_bagheri: 'rare',
  cd_leg_char_avini: 'rare',
  cd_rare_char_ahmadi_roshan: 'rare',
  cd_rare_char_salami: 'rare',
  cd_rare_char_mohammad_bagheri: 'rare',
  cd_rare_char_mohammad_jahanara: 'rare',
  cd_rare_char_aliakbar_shiroudi: 'rare',
  cd_rare_char_mohsen_fakhrizadeh: 'rare',
  cd_rare_char_nasirzadeh: 'rare',
  cd_rare_char_zahedi: 'rare',
  cd_rare_char_fuad_shukr: 'rare',
  cd_rare_char_ibrahim_aqil: 'rare',
  cd_rare_char_mohammad_deif: 'rare',
  cd_rare_char_mahmoud_bagheri: 'rare',
  cd_rare_char_fereydoon_abbasi: 'rare',
  cd_rare_char_tehranchi: 'rare',
  cd_rare_char_shahriari: 'rare',
  cd_rare_char_rezaeinejad: 'rare',
  cd_rare_char_keshvari: 'rare',
  cd_rare_char_fakoori: 'rare',
  // معمولی (29 — شخصیت‌ها و شهدا — نقره‌ای و سفید)
  cd_com_char_fahmideh: 'common',
  cd_com_char_baqir_hakim: 'common',
  cd_com_char_mahmoud_kaveh: 'common',
  cd_com_char_hamid_bakeri: 'common',
  cd_com_char_yousef_kolahdouz: 'common',
  cd_com_char_ahmad_kazemi: 'common',
  cd_com_char_mohsen_hojaji: 'common',
  cd_com_char_ebrahim_hadi: 'common',
  cd_com_char_mostafa_sadrzadeh: 'common',
  cd_com_char_mohammadali_rajai: 'common',
  cd_com_char_javad_bahonar: 'common',
  cd_com_char_hassan_ayat: 'common',
  cd_com_char_reza_dastvareh: 'common',
  cd_com_char_minouchehr: 'common',
  cd_com_char_zolfaghari: 'common',
  cd_com_char_jabal_amelian: 'common',
  cd_com_char_mozaffarinia: 'common',
  cd_com_char_alimohammadi: 'common',
  cd_com_char_naeini: 'common',
  cd_com_char_sheikhiyan: 'common',
  cd_com_char_borounesi: 'common',
  cd_com_char_doran: 'common',
  cd_com_char_alamolhoda: 'common',
  cd_com_char_chitsazian: 'common',
  cd_com_char_razavi: 'common',
  cd_com_char_fallahi: 'common',
  cd_com_char_baghaei: 'common',
  cd_com_char_vazvaei: 'common',
  cd_com_char_baghani: 'common',

  // --- 2) ارگان‌های نظامی (38: 5 legendary, 11 epic, 11 rare, 11 common) ---
  cd_leg_org_setadkol: 'legendary',
  cd_leg_org_mod: 'legendary',
  cd_leg_org_sepah: 'legendary',
  cd_leg_org_artesh: 'legendary',
  cd_leg_org_hezbollah: 'legendary',
  cd_epic_org_vaja: 'epic',
  cd_rare_org_quds: 'epic',
  cd_rare_org_aerospace: 'epic',
  cd_epic_org_ground: 'epic',
  cd_rare_org_ansarallah: 'epic',
  cd_epic_org_basij: 'epic',
  cd_leg_org_radwan: 'epic',
  cd_leg_org_saberin: 'epic',
  cd_leg_org_nohed65: 'epic',
  cd_epic_org_snsf: 'epic',
  cd_epic_org_takavaran: 'epic',
  cd_rare_org_irgc_navy: 'rare',
  cd_rare_org_army_navy: 'rare',
  cd_rare_org_army_airforce: 'rare',
  cd_rare_org_nezaja: 'rare',
  cd_rare_org_padaja: 'rare',
  cd_rare_org_faraja: 'rare',
  cd_rare_org_havanirooz: 'rare',
  cd_rare_org_airborne55: 'rare',
  cd_rare_org_qassam: 'rare',
  cd_rare_org_hashd_shaabi: 'rare',
  cd_rare_org_kataib_hezbollah: 'rare',
  cd_com_org_handala: 'common',
  cd_com_org_asaib_ahl_alhaq: 'common',
  cd_com_org_nujaba: 'common',
  cd_com_org_fatemiyoun: 'common',
  cd_com_org_zaynabiyoun: 'common',
  cd_com_org_hamas: 'common',
  cd_com_org_saraya: 'common',
  cd_com_org_yegan_vizheh: 'common',
  cd_com_org_havadarya: 'common',
  cd_com_org_lashkar16: 'common',
  cd_com_org_sepah_tehran: 'common',

  // --- 3) موشک‌ها (40: 4 legendary, 7 epic, 12 rare, 17 common) ---
  cd_leg_msl_fattah2: 'legendary',
  cd_leg_msl_khorramshahr4: 'legendary',
  cd_leg_msl_sejjil: 'legendary',
  cd_rare_msl_fattah1: 'legendary',
  cd_rare_msl_kheibarshekan: 'epic',
  cd_rare_msl_df17: 'epic',
  cd_epic_msl_haj_qasem: 'epic',
  cd_epic_msl_dezful: 'epic',
  cd_rare_msl_emad: 'epic',
  cd_epic_msl_qasem_basir: 'epic',
  cd_epic_msl_paveh: 'epic',
  cd_rare_msl_ghadr: 'rare',
  cd_rare_msl_qiam: 'rare',
  cd_rare_msl_fateh110: 'rare',
  cd_rare_msl_zolfaghar: 'rare',
  cd_rare_msl_hoveizeh: 'rare',
  cd_rare_msl_kowsar: 'rare',
  cd_rare_msl_rezvan: 'rare',
  cd_rare_msl_jihad: 'rare',
  cd_rare_msl_zircon: 'rare',
  cd_rare_msl_iskander_m: 'rare',
  cd_rare_msl_sayyad4b: 'rare',
  cd_rare_msl_zolfaghar_basir: 'rare',
  cd_com_msl_zelzal: 'common',
  cd_com_msl_nazeat: 'common',
  cd_com_msl_noor: 'common',
  cd_com_msl_abumahdi: 'common',
  cd_com_msl_raad: 'common',
  cd_com_msl_khalijfars: 'common',
  cd_com_msl_fath360: 'common',
  cd_com_msl_bm450: 'common',
  cd_com_msl_fateh313: 'common',
  cd_com_msl_shahab3: 'common',
  cd_com_msl_soumar: 'common',
  cd_com_msl_qader: 'common',
  cd_com_msl_nasr: 'common',
  cd_com_msl_ghadir: 'common',
  cd_com_msl_taer2: 'common',
  cd_com_msl_almas: 'common',
  cd_com_msl_misagh3: 'common',

  // --- 4) پهپادها (40: 8 legendary, 8 epic, 11 rare, 13 common) ---
  cd_leg_drn_shahed136: 'legendary',
  cd_leg_drn_shahed149: 'legendary',
  cd_leg_drn_mohajer6: 'legendary',
  cd_leg_drn_shahed171: 'legendary',
  cd_leg_drn_shahed358: 'legendary',
  cd_leg_drn_shahed238: 'legendary',
  cd_leg_drn_gj11_sharp_sword: 'legendary',
  cd_leg_drn_s70_okhotnik: 'legendary',
  cd_epic_drn_karrar: 'epic',
  cd_epic_drn_ababil3: 'epic',
  cd_rare_drn_mohajer10: 'epic',
  cd_rare_drn_akinci: 'epic',
  cd_leg_drn_geran5: 'epic',
  cd_epic_drn_aksungur: 'epic',
  cd_epic_drn_zala_lancet: 'epic',
  cd_epic_drn_wing_loong_2: 'epic',
  cd_rare_drn_shahed129: 'rare',
  cd_rare_drn_shahed191: 'rare',
  cd_rare_drn_fotros: 'rare',
  cd_rare_drn_raad3: 'rare',
  cd_rare_drn_ch5: 'rare',
  cd_rare_drn_kaman22: 'rare',
  cd_rare_drn_arash2: 'rare',
  cd_rare_drn_bayraktar_tb2: 'rare',
  cd_rare_drn_shahed107: 'rare',
  cd_rare_drn_kaman12: 'rare',
  cd_rare_drn_ababil5: 'rare',
  cd_com_drn_qaher313: 'common',
  cd_com_drn_yasir: 'common',
  cd_com_drn_ababil2: 'common',
  cd_com_drn_hamaseh: 'common',
  cd_com_drn_orlan10: 'common',
  cd_com_drn_sayeh: 'common',
  cd_com_drn_ghasedak: 'common',
  cd_com_drn_homa: 'common',
  cd_com_drn_shahed101: 'common',
  cd_com_drn_mohajer4: 'common',
  cd_com_drn_ababil4: 'common',
  cd_com_drn_zala_kub: 'common',
  cd_com_drn_meraj532: 'common',

  // --- 5) اسلحه‌ها (54: 3 legendary, 8 epic, 15 rare, 28 common) ---
  cd_leg_wpn_ak47: 'legendary',
  cd_leg_wpn_hk416: 'legendary',
  cd_leg_wpn_scar: 'legendary',
  cd_rare_wpn_ak12: 'epic',
  cd_epic_wpn_an94: 'epic',
  cd_epic_wpn_steyr_aug: 'epic',
  cd_leg_wpn_qbz191: 'epic',
  cd_rare_wpn_g36: 'epic',
  cd_rare_wpn_sig550: 'epic',
  cd_rare_wpn_svd: 'epic',
  cd_epic_wpn_baher: 'epic',
  cd_rare_wpn_ak103: 'rare',
  cd_rare_wpn_ak74m: 'rare',
  cd_rare_wpn_aek971: 'rare',
  cd_rare_wpn_as_val: 'rare',
  cd_rare_wpn_vss_vintorez: 'rare',
  cd_rare_wpn_g3: 'rare',
  cd_rare_wpn_fn_fal: 'rare',
  cd_rare_wpn_qbz95: 'rare',
  cd_leg_wpn_ak74u: 'rare',
  cd_rare_wpn_famas: 'rare',
  cd_rare_wpn_masaf: 'rare',
  cd_rare_wpn_shaher: 'rare',
  cd_rare_wpn_arash: 'rare',
  cd_rare_wpn_khaybar_kh2002: 'rare',
  cd_rare_wpn_mp5: 'rare',
  cd_com_wpn_akm: 'common',
  cd_com_wpn_ak74: 'common',
  cd_com_wpn_ak101: 'common',
  cd_com_wpn_ak203: 'common',
  cd_com_wpn_rpk74: 'common',
  cd_com_wpn_pkm: 'common',
  cd_com_wpn_dshk: 'common',
  cd_com_wpn_kord: 'common',
  cd_com_wpn_sv98: 'common',
  cd_com_wpn_svch: 'common',
  cd_com_wpn_zoaf: 'common',
  cd_com_wpn_makarov: 'common',
  cd_com_wpn_glock17: 'common',
  cd_com_wpn_beretta_m9: 'common',
  cd_com_wpn_mp7: 'common',
  cd_com_wpn_pp19_vityaz: 'common',
  cd_com_wpn_ppsh41: 'common',
  cd_com_wpn_saiga12: 'common',
  cd_com_wpn_benelli_m4: 'common',
  cd_com_wpn_rpg7: 'common',
  cd_com_wpn_rpg29: 'common',
  cd_com_wpn_dehlavieh: 'common',
  cd_com_wpn_sayyad2: 'common',
  cd_com_wpn_nakhjir: 'common',
  cd_com_wpn_m249_saw: 'common',
  cd_rare_wpn_czbren2: 'common',
  cd_rare_wpn_arx160: 'common',
  cd_rare_wpn_mpt76: 'common',

  // --- 6) جنگنده‌ها (35: 5 legendary, 6 epic, 9 rare, 15 common) ---
  cd_leg_ftr_su57: 'legendary',
  cd_leg_ftr_j20: 'legendary',
  cd_rare_ftr_su35s: 'legendary',
  cd_leg_ftr_rafale: 'legendary',
  cd_leg_ftr_f14a: 'legendary',
  cd_rare_ftr_su30sm: 'epic',
  cd_epic_ftr_mig31: 'epic',
  cd_rare_ftr_j10c: 'epic',
  cd_epic_ftr_typhoon: 'epic',
  cd_epic_ftr_su34: 'epic',
  cd_leg_ftr_j35: 'epic',
  cd_rare_ftr_mig29: 'rare',
  cd_rare_ftr_j16: 'rare',
  cd_rare_ftr_su27: 'rare',
  cd_rare_ftr_gripen: 'rare',
  cd_rare_ftr_mirage2000: 'rare',
  cd_rare_ftr_f4e: 'rare',
  cd_rare_ftr_yak130: 'rare',
  cd_rare_ftr_mig25: 'rare',
  cd_rare_ftr_kaan: 'rare',
  cd_com_ftr_mig35: 'common',
  cd_com_ftr_j11: 'common',
  cd_com_ftr_j15: 'common',
  cd_com_ftr_jf17: 'common',
  cd_com_ftr_tejas: 'common',
  cd_com_ftr_mig23: 'common',
  cd_com_ftr_su24: 'common',
  cd_com_ftr_su25: 'common',
  cd_com_ftr_su22: 'common',
  cd_com_ftr_f5e: 'common',
  cd_com_ftr_saeqeh: 'common',
  cd_com_ftr_mirage_f1: 'common',
  cd_com_ftr_f7: 'common',
  cd_com_ftr_mig21: 'common',
  cd_com_ftr_l15: 'common',

  // --- 7) بالگردها (20: 2 legendary, 2 epic, 7 rare, 9 common) ---
  cd_leg_hlc_mi28nm: 'legendary',
  cd_leg_hlc_z10me: 'legendary',
  cd_leg_hlc_ka52: 'epic',
  cd_epic_hlc_mi26: 'epic',
  cd_rare_hlc_mi35m: 'rare',
  cd_rare_hlc_toufan2: 'rare',
  cd_rare_hlc_chinook: 'rare',
  cd_rare_hlc_prachand: 'rare',
  cd_rare_hlc_ah1j: 'rare',
  cd_rare_hlc_mi24: 'rare',
  cd_rare_hlc_t129: 'rare',
  cd_com_hlc_mi17: 'common',
  cd_com_hlc_mi8: 'common',
  cd_com_hlc_shahed285: 'common',
  cd_com_hlc_saba248: 'common',
  cd_com_hlc_bell214: 'common',
  cd_com_hlc_shahed278: 'common',
  cd_com_hlc_bell206: 'common',
  cd_com_hlc_rh53d: 'common',
  cd_com_hlc_z19: 'common',
};

const CARD_TIER_BASE_PRICE: Record<'common' | 'rare' | 'epic' | 'legendary', number> = {
  common: 1200,
  rare: 2400,
  epic: 5200,
  legendary: 11000,
};

const CARD_CATEGORY_PRICE_MULT: Record<CardThemeCategory, number> = {
  characters: 1.2,
  organizations: 1.15,
  missiles: 1.1,
  fighters: 1.1,
  drones: 1.0,
  helicopters: 0.98,
  weapons: 0.9,
};

function resolveCardTier(spec: RawCardSpec): 'common' | 'rare' | 'epic' | 'legendary' {
  return CARD_TIER_BY_ID[spec.id] ?? spec.rarity;
}

function resolveTierAlignedPrice(
  spec: RawCardSpec,
  tier: 'common' | 'rare' | 'epic' | 'legendary'
): number {
  const base = CARD_TIER_BASE_PRICE[tier] * CARD_CATEGORY_PRICE_MULT[spec.cardCategory];
  // Small deterministic variance derived from original scaled price so cards aren't identical
  const variance = (scaleCardPrice(spec.price) % 400) - 150;
  return Math.max(800, Math.round((base + variance) / 50) * 50);
}

const RARITY_SORT_RANK: Record<'common' | 'rare' | 'epic' | 'legendary', number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

function inferCardSubType(spec: RawCardSpec): string {
  if (spec.cardSubType) return spec.cardSubType;
  const id = spec.id;
  const name = spec.name;

  switch (spec.cardCategory) {
    case 'characters': {
      if (
        id.includes('fakhrizadeh') ||
        id.includes('ahmadi_roshan') ||
        id.includes('shahriari') ||
        id.includes('abbasi') ||
        id.includes('tehranchi') ||
        id.includes('rezaeinejad') ||
        id.includes('minouchehr') ||
        id.includes('zolfaghari') ||
        id.includes('jabal_amelian') ||
        id.includes('mozaffarinia') ||
        id.includes('alimohammadi')
      ) {
        return 'دانشمندان هسته‌ای';
      }
      if (
        id.includes('khomeini') ||
        id.includes('khamenei') ||
        id.includes('raisi') ||
        id.includes('beheshti') ||
        id.includes('motahhari') ||
        id.includes('baqir_sadr') ||
        id.includes('rajai') ||
        id.includes('bahonar') ||
        id.includes('ayat') ||
        id.includes('baqir_hakim') ||
        id.includes('avini')
      ) {
        return 'رهبران و اندیشمندان';
      }
      if (
        id.includes('nasrallah') ||
        id.includes('abbas_mousavi') ||
        id.includes('mughniyeh') ||
        id.includes('safieddine') ||
        id.includes('muhandis') ||
        id.includes('sinwar') ||
        id.includes('haniyeh') ||
        id.includes('zahedi') ||
        id.includes('fuad_shukr') ||
        id.includes('ibrahim_aqil') ||
        id.includes('mohammad_deif') ||
        id.includes('hojaji') ||
        id.includes('sadrzadeh') ||
        id.includes('baghani')
      ) {
        return 'محور مقاومت و مدافعان حرم';
      }
      return 'فرماندهان و قهرمانان دفاعی';
    }
    case 'organizations': {
      if (
        id.includes('hezbollah') ||
        id.includes('radwan') ||
        id.includes('ansarallah') ||
        id.includes('hashd') ||
        id.includes('kataib') ||
        id.includes('asaib') ||
        id.includes('nujaba') ||
        id.includes('fatemiyoun') ||
        id.includes('zaynabiyoun') ||
        id.includes('hamas') ||
        id.includes('qassam') ||
        id.includes('saraya') ||
        id.includes('handala')
      ) {
        return 'جبهه مقاومت منطقه‌ای';
      }
      if (
        id.includes('nohed') ||
        id.includes('saberin') ||
        id.includes('snsf') ||
        id.includes('takavaran') ||
        id.includes('airborne55') ||
        id.includes('yegan_vizheh')
      ) {
        return 'یگان‌های نیروهای ویژه';
      }
      if (id.includes('vaja') || id.includes('faraja')) {
        return 'نهادهای امنیتی و اطلاعاتی';
      }
      return 'نیروهای مسلح جمهوری اسلامی';
    }
    case 'missiles': {
      if (id.includes('fattah') || id.includes('df17')) return 'هایپرسونیک';
      if (id.includes('hoveizeh') || id.includes('kowsar') || id.includes('noor') || id.includes('abumahdi') || id.includes('raad')) {
        return 'کروز و ضدکشتی';
      }
      if (id.includes('fateh') || id.includes('zolfaghar') || id.includes('dezful') || id.includes('zelzal') || id.includes('nazeat')) {
        return 'بالستیک تاکتیکی';
      }
      return 'بالستیک دوربرد';
    }
    case 'drones': {
      if (
        id.includes('shahed136') ||
        id.includes('shahed238') ||
        id.includes('lancet') ||
        id.includes('zala_kub') ||
        id.includes('meraj532') ||
        id.includes('geran') ||
        id.includes('raad3') ||
        id.includes('arash2') ||
        id.includes('shahed107') ||
        id.includes('shahed101') ||
        id.includes('ghasedak')
      ) {
        return 'انتحاری و پرسه‌زن';
      }
      if (id.includes('shahed358') || id.includes('sayeh')) return 'پدافندی';
      if (id.includes('orlan') || id.includes('yasir') || id.includes('mohajer4') || id.includes('homa') || id.includes('shahed171') || id.includes('shahed191') || id.includes('gj11') || id.includes('okhotnik')) {
        return 'شناسایی و رادارگریز';
      }
      return 'رزمی و تهاجمی';
    }
    case 'weapons': {
      if (id.includes('sv98') || id.includes('svch') || id.includes('vss') || id.includes('svd') || id.includes('baher') || id.includes('shaher') || id.includes('arash') || id.includes('sayyad') || id.includes('nakhjir')) {
        return 'تک‌تیرانداز و دقیق';
      }
      if (id.includes('dshk') || id.includes('kord') || id.includes('pkm') || id.includes('rpk') || id.includes('rpd') || id.includes('m249')) {
        return 'تیربار و پشتیبانی';
      }
      if (id.includes('mp5') || id.includes('mp7') || id.includes('pp19') || id.includes('tondar') || id.includes('ppsh')) {
        return 'مسلسل دستی (SMG)';
      }
      if (id.includes('zoaf') || id.includes('makarov') || id.includes('glock') || id.includes('beretta_m9')) {
        return 'کلت کمری سازمانی';
      }
      if (id.includes('saiga') || id.includes('benelli')) {
        return 'شاتگان رزمی';
      }
      if (id.includes('rpg') || id.includes('dehlavieh')) {
        return 'ضدزره پیاده';
      }
      if (id.includes('g3') || id.includes('scar') || id.includes('fal') || id.includes('as_val') || id.includes('masaf') || id.includes('khaybar')) {
        return 'نبرد و تخصصی';
      }
      return 'تفنگ تهاجمی';
    }
    case 'fighters': {
      if (id.includes('su57') || id.includes('j20') || id.includes('j35')) return 'نسل پنجم رادارگریز';
      if (id.includes('mig31')) return 'رهگیر مافوق صوت';
      if (id.includes('su34')) return 'بمب‌افکن تاکتیکی';
      if (id.includes('su35') || id.includes('su30') || id.includes('su27') || id.includes('j16') || id.includes('j11') || id.includes('j15')) {
        return 'برتری هوایی سنگین';
      }
      return 'چندمنظوره تاکتیکی';
    }
    case 'helicopters': {
      if (name.includes('شینوک') || name.includes('Mi-26') || name.includes('Mi-17') || name.includes('Mi-8')) {
        return 'ترابری نظامی';
      }
      return 'تهاجمی و پشتیبانی';
    }
  }
}

export const CARD_CATALOG: CosmeticItem[] = [
  ...COMMON_CARD_SPECS,
  ...RARE_CARD_SPECS,
  ...LEGENDARY_CARD_SPECS,
]
  .map((spec): CosmeticItem => {
    const tier = resolveCardTier(spec);
    const subType = inferCardSubType(spec);
    return {
      id: spec.id,
      category: 'card',
      name: spec.name,
      description: `کارت ${RARITY_META[tier].label} · ${getCardCategoryLabel(spec.cardCategory)} (${subType})`,
      rarity: tier,
      price: resolveTierAlignedPrice(spec, tier),
      cardCategory: spec.cardCategory,
      cardSubType: subType,
      imagePath: spec.imagePath,
      imageSrc: resolveAsset(spec.imagePath),
    };
  })
  .sort((a, b) => {
    const ra = RARITY_SORT_RANK[a.rarity as 'common' | 'rare' | 'epic' | 'legendary'] ?? 3;
    const rb = RARITY_SORT_RANK[b.rarity as 'common' | 'rare' | 'epic' | 'legendary'] ?? 3;
    if (ra !== rb) return ra - rb;
    return b.price - a.price;
  });

// =========================================================
// 4. AUTO-UNLOCKED LEVEL TITLES (50 LEVELS)
// =========================================================

export interface LevelTitleItem extends CosmeticItem {
  level: number;
  minXp: number;
  stageId: 1 | 2 | 3 | 4 | 5;
  stageName: string;
}

export const LEVEL_TITLE_CATALOG: LevelTitleItem[] = LEVEL_50_CATALOG.map((lv) => {
  const stage = LEVEL_STAGES[lv.stageId - 1];
  return {
    id: lv.titleId,
    category: 'title',
    name: lv.title,
    titleText: lv.title,
    description: `${stage.label} · سطح ${lv.level}`,
    rarity: stage.rarity,
    price: 0,
    starter: lv.level === 1,
    level: lv.level,
    minXp: lv.minXp,
    stageId: lv.stageId,
    stageName: lv.stageName,
  };
});

/** @deprecated Kept for legacy compatibility; titles are earned strictly via XP. */
export const TITLE_CATALOG: CosmeticItem[] = LEVEL_TITLE_CATALOG;

// =========================================================
// 5. PRESTIGE THEMES CATALOG (18 SKINS)
// =========================================================

// PRESTIGE_THEME_CATALOG is imported & re-exported from ./cosmeticsMeta

// =========================================================
// 6. BANNERS CATALOG (4 AFFORDABLE SIMPLE GRADIENTS + 8 UPLOADED ARTWORKS)
// =========================================================

export const BANNER_CATALOG: CosmeticItem[] = [
  // --- Simple Affordable Gradients (4) ---
  {
    id: 'bn_minimal',
    category: 'banner',
    name: 'گرادیانت کلاسیک',
    description: 'پس‌زمینه گرادیانت تیره و ساده پایه',
    rarity: 'common',
    price: 0,
    starter: true,
  },
  {
    id: 'bn_grad_silver',
    category: 'banner',
    name: 'گرادیانت نقره‌ای',
    description: 'طیف متالیک نقره‌ای و ذغالی ساده',
    rarity: 'common',
    price: 240,
  },
  {
    id: 'bn_grad_blue',
    category: 'banner',
    name: 'گرادیانت آبی اقیانوسی',
    description: 'طیف آرام آبی سرمه‌ای تا فیروزه‌ای',
    rarity: 'common',
    price: 360,
  },
  {
    id: 'bn_grad_purple',
    category: 'banner',
    name: 'گرادیانت بنفش کهکشانی',
    description: 'طیف ساده بنفش عمیق و یاقوتی',
    rarity: 'common',
    price: 480,
  },

  // --- Uploaded Illustrated Banners (8) ---
  {
    id: 'bn_img_arsenal',
    category: 'banner',
    name: 'زرادخانه تاکتیکی',
    description: 'طرح نقره‌ای-فولادی با تجهیزات رزمی و تاکتیکی',
    rarity: 'rare',
    price: 1450,
    imagePath: 'banners/tactical-arsenal.webp',
    imageSrc: resolveAsset('banners/tactical-arsenal.webp'),
  },
  {
    id: 'bn_img_science',
    category: 'banner',
    name: 'علم و فناوری',
    description: 'طیف آبی علمی با نمادهای دانش، نجوم و مهندسی',
    rarity: 'rare',
    price: 1850,
    imagePath: 'banners/science-and-knowledge.webp',
    imageSrc: resolveAsset('banners/science-and-knowledge.webp'),
  },
  {
    id: 'bn_img_ground',
    category: 'banner',
    name: 'اقتدار نیروی زمینی',
    description: 'پس‌زمینه سبز زیتونی با سیلوئت زرهی و رزم زمینی',
    rarity: 'rare',
    price: 2300,
    imagePath: 'banners/ground-forces-tank.webp',
    imageSrc: resolveAsset('banners/ground-forces-tank.webp'),
  },
  {
    id: 'bn_img_naval',
    category: 'banner',
    name: 'ناوگان دریایی',
    description: 'طیف آبی عمیق دریایی با ناوچه‌ها و زیردریایی',
    rarity: 'rare',
    price: 2800,
    imagePath: 'banners/naval-fleet.webp',
    imageSrc: resolveAsset('banners/naval-fleet.webp'),
  },
  {
    id: 'bn_img_aerospace',
    category: 'banner',
    name: 'نیروی هوافضا',
    description: 'طیف بنفش-فیروزه‌ای با موشک‌ها و جنگنده‌های راهبردی',
    rarity: 'epic',
    price: 4600,
    imagePath: 'banners/aerospace-missiles.webp',
    imageSrc: resolveAsset('banners/aerospace-missiles.webp'),
  },
  {
    id: 'bn_img_quds',
    category: 'banner',
    name: 'قدس و مقاومت',
    description: 'طیف سرخ یاقوتی با نماد قدس شریف و ایستادگی',
    rarity: 'epic',
    price: 5900,
    imagePath: 'banners/al-quds-resistance.webp',
    imageSrc: resolveAsset('banners/al-quds-resistance.webp'),
  },
  {
    id: 'bn_img_iran',
    category: 'banner',
    name: 'ایران سرافراز',
    description: 'طیف فیروزه‌ای اصیل با نقشه ایران و ستون‌های تاریخی',
    rarity: 'legendary',
    price: 9800,
    imagePath: 'banners/iran-persian-heritage.webp',
    imageSrc: resolveAsset('banners/iran-persian-heritage.webp'),
  },
  {
    id: 'bn_img_golden_shrine',
    category: 'banner',
    name: 'حریم طلایی',
    description: 'پس‌زمینه طلایی فاخر با گنبدها و مناره‌های اسلامی',
    rarity: 'legendary',
    price: 13500,
    imagePath: 'banners/islamic-architecture-gold.webp',
    imageSrc: resolveAsset('banners/islamic-architecture-gold.webp'),
  },
];

// =========================================================
// 7. COMPLETION EFFECTS CATALOG (4 SKINS)
// =========================================================

export const EFFECT_CATALOG: CosmeticItem[] = [
  {
    id: 'ef_classic',
    category: 'effect',
    name: 'کلاسیک تمیز',
    description: 'بازخورد رنگی هماهنگ با تم برنامه',
    rarity: 'common',
    price: 0,
    starter: true,
  },
  {
    id: 'ef_neon_pulse',
    category: 'effect',
    name: 'پالس نئونی',
    description: 'درخشش حلقه‌ای فیروزه‌ای-بنفش هنگام تکمیل کار',
    rarity: 'rare',
    price: 2100,
  },
  {
    id: 'ef_star_shower',
    category: 'effect',
    name: 'بارش ستاره مینیمال',
    description: 'پراکندگی ستاره‌های درخشان هنگام تکمیل و ۱۰۰٪',
    rarity: 'epic',
    price: 5800,
  },
  {
    id: 'ef_golden_spark',
    category: 'effect',
    name: 'جرقه طلایی',
    description: 'افکت ویژه جرقه‌های طلایی سلطنتی روی تیک و ۱۰۰٪',
    rarity: 'legendary',
    price: 15000,
  },
];

export const APP_ICON_CATALOG: CosmeticItem[] = [
  {
    id: 'ai_royal_blue',
    category: 'app_icon',
    name: 'آبی سلطنتی',
    description: 'آیکون پیش‌فرض برنامه روزدار روی صفحه اصلی گوشی',
    rarity: 'common',
    price: 0,
    starter: true,
    imageSrc: appIconRoyalBlueImg,
    appIconKey: 'royal_blue',
  },
  {
    id: 'ai_teal',
    category: 'app_icon',
    name: 'فیروزه‌ای اقیانوسی',
    description: 'نسخه فیروزه‌ای آرامش‌بخش برای آیکون صفحه اصلی',
    rarity: 'common',
    price: 450,
    imageSrc: appIconTealImg,
    appIconKey: 'teal',
  },
  {
    id: 'ai_emerald',
    category: 'app_icon',
    name: 'سبز زمردی',
    description: 'آیکون سبز عمیق و کلاسیک برای صفحه گوشی',
    rarity: 'common',
    price: 550,
    imageSrc: appIconEmeraldImg,
    appIconKey: 'emerald',
  },
  {
    id: 'ai_coral',
    category: 'app_icon',
    name: 'مرجانی گرم',
    description: 'طراحی مرجانی لطیف و متفاوت روی لانچر گوشی',
    rarity: 'uncommon',
    price: 950,
    imageSrc: appIconCoralImg,
    appIconKey: 'coral',
  },
  {
    id: 'ai_amber',
    category: 'app_icon',
    name: 'نارنجی کهربایی',
    description: 'آیکون نارنجی درخشان برای جلب توجه در صفحه اصلی',
    rarity: 'rare',
    price: 1450,
    imageSrc: appIconAmberImg,
    appIconKey: 'amber',
  },
  {
    id: 'ai_flame',
    category: 'app_icon',
    name: 'قرمز آتشین',
    description: 'آیکون سرخ پرقدرت برای روحیه جنگندگی روزانه',
    rarity: 'rare',
    price: 1650,
    imageSrc: appIconFlameImg,
    appIconKey: 'flame',
  },
  {
    id: 'ai_violet',
    category: 'app_icon',
    name: 'بنفش یاقوتی',
    description: 'نسخه بنفش عمیق و مدرن برای آیکون روزدار',
    rarity: 'epic',
    price: 2400,
    imageSrc: appIconVioletImg,
    appIconKey: 'violet',
  },
  {
    id: 'ai_magenta',
    category: 'app_icon',
    name: 'سرخابی نئونی',
    description: 'آیکون سرخابی خاص و چشم‌نواز روی صفحه گوشی',
    rarity: 'epic',
    price: 2700,
    imageSrc: appIconMagentaImg,
    appIconKey: 'magenta',
  },
  {
    id: 'ai_crimson',
    category: 'app_icon',
    name: 'زرشکی سلطنتی',
    description: 'آیکون زرشکی لوکس و باشکوه با پس‌زمینه تیره',
    rarity: 'epic',
    price: 3100,
    imageSrc: appIconCrimsonImg,
    appIconKey: 'crimson',
  },
  {
    id: 'ai_gold',
    category: 'app_icon',
    name: 'طلایی لوکس',
    description: 'آیکون افسانه‌ای طلایی روزدار؛ نماد استمرار و اراده',
    rarity: 'legendary',
    price: 5500,
    imageSrc: appIconGoldImg,
    appIconKey: 'gold',
  },
];

export const ALL_COSMETICS: CosmeticItem[] = [
  ...AVATAR_CATALOG,
  ...FRAME_CATALOG,
  ...CARD_CATALOG,
  ...PRESTIGE_THEME_CATALOG,
  ...BANNER_CATALOG,
  ...EFFECT_CATALOG,
  ...APP_ICON_CATALOG,
];

export const STARTER_OWNED_IDS: string[] = ALL_COSMETICS.filter((c) => c.starter).map((c) => c.id);

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return ALL_COSMETICS.find((c) => c.id === id);
}

export function getAppIconCosmeticById(id?: string): CosmeticItem {
  return APP_ICON_CATALOG.find((c) => c.id === id) ?? APP_ICON_CATALOG[0];
}

export function getPrestigeThemeItemByPreset(presetId: AccentPresetId): CosmeticItem | undefined {
  return PRESTIGE_THEME_CATALOG.find((t) => t.themePresetId === presetId);
}

// =========================================================
// SUPPLY CRATES
// =========================================================

export interface SupplyCrateDef {
  id: 'crate_silver' | 'crate_epic' | 'crate_legendary';
  name: string;
  subtitle: string;
  cost: number;
  accentFrom: string;
  accentTo: string;
  rarity: CosmeticRarity;
  weights: Record<CosmeticRarity, number>;
}

export const SUPPLY_CRATES: SupplyCrateDef[] = [
  {
    id: 'crate_silver',
    name: 'صندوق نقره‌ای',
    subtitle: 'شانس دریافت آواتار، قاب، تم، بنر و افکت‌های کلکسیونی پایه',
    cost: 680,
    accentFrom: '#64748b',
    accentTo: '#38bdf8',
    rarity: 'rare',
    weights: {common: 50, uncommon: 16, rare: 24, epic: 8, legendary: 2},
  },
  {
    id: 'crate_epic',
    name: 'صندوق حماسی',
    subtitle: 'تضمین شانس بالای آواتار، قاب و آیتم‌های کمیاب و حماسی',
    cost: 1950,
    accentFrom: '#7c3aed',
    accentTo: '#ec4899',
    rarity: 'epic',
    weights: {common: 10, uncommon: 18, rare: 40, epic: 25, legendary: 7},
  },
  {
    id: 'crate_legendary',
    name: 'صندوق طلایی افسانه‌ای',
    subtitle: 'بدون آیتم معمولی! بالاترین شانس آیتم‌ها و تم‌های افسانه‌ای',
    cost: 4400,
    accentFrom: '#d97706',
    accentTo: '#facc15',
    rarity: 'legendary',
    weights: {common: 0, uncommon: 10, rare: 25, epic: 40, legendary: 25},
  },
];

export interface CrateRollResult {
  item: CosmeticItem;
  isDuplicate: boolean;
  refundCoins: number;
}

export function rollSupplyCrate(
  crate: SupplyCrateDef,
  ownedIds: string[]
): CrateRollResult {
  const pool = ALL_COSMETICS.filter((c) => !c.starter && c.category !== 'card');
  const tiers: CosmeticRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const totalWeight = tiers.reduce((acc, t) => acc + (crate.weights[t] ?? 0), 0);
  let r = Math.random() * totalWeight;
  let chosenRarity: CosmeticRarity = 'common';
  for (const tier of tiers) {
    r -= crate.weights[tier] ?? 0;
    if (r <= 0) {
      chosenRarity = tier;
      break;
    }
  }

  const tierItems = pool.filter((i) => i.rarity === chosenRarity);
  const unownedInTier = tierItems.filter((i) => !ownedIds.includes(i.id));

  let picked: CosmeticItem;
  if (unownedInTier.length > 0 && Math.random() < 0.78) {
    picked = unownedInTier[Math.floor(Math.random() * unownedInTier.length)];
  } else if (tierItems.length > 0) {
    picked = tierItems[Math.floor(Math.random() * tierItems.length)];
  } else {
    picked = pool[Math.floor(Math.random() * pool.length)];
  }

  const isDuplicate = ownedIds.includes(picked.id);
  const refundCoins = isDuplicate ? Math.max(120, Math.round(picked.price * 0.45)) : 0;

  return {item: picked, isDuplicate, refundCoins};
}

// =========================================================
// FACELESS VECTOR WEBP AVATAR ARTWORK COMPONENT
// =========================================================

const AVATAR_BY_ID = new Map(AVATAR_CATALOG.map((item) => [item.id, item]));
const CARD_BY_ID = new Map(CARD_CATALOG.map((item) => [item.id, item]));
const BANNER_BY_ID = new Map(BANNER_CATALOG.map((item) => [item.id, item]));

export const AvatarArtwork: React.FC<{avatarId: string; className?: string}> = React.memo(
  ({avatarId, className = 'h-full w-full'}) => {
    const item = AVATAR_BY_ID.get(avatarId) ?? AVATAR_CATALOG[0];
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
      setImgFailed(false);
    }, [item?.imageSrc]);

    if (item?.imageSrc && !imgFailed) {
      return (
        <img
          src={item.imageSrc}
          alt={item.name || 'آواتار'}
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${className} object-cover object-top select-none`}
        />
      );
    }

    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-800 text-xs font-black text-white/80`}
      >
        {item?.name ? item.name.slice(0, 2) : 'آ'}
      </div>
    );
  }
);
AvatarArtwork.displayName = 'AvatarArtwork';

// =========================================================
// REFINED METALLIC & TACTICAL AVATAR FRAME OVERLAYS (16 SKINS)
// Palette: Silver, Matte Black, Gold, Warm Cream, Olive Drab, Blue & Deep Navy
// Clean, architectural, never cluttered
// =========================================================

export function getFrameStyle(frameId: string): {
  outerStyle: React.CSSProperties;
  badgeColor?: string;
  hasCrown?: boolean;
} {
  switch (frameId) {
    case 'fr_silver':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #f8fafc 0%, #94a3b8 50%, #cbd5e1 100%)',
          padding: '3.5px',
          boxShadow: '0 4px 14px -4px rgba(148,163,184,0.45)',
        },
      };
    case 'fr_cream_ivory':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #faf6ee 0%, #e7dec8 55%, #d5c7a9 100%)',
          padding: '3.5px',
          boxShadow: '0 4px 14px -4px rgba(213,199,169,0.4)',
        },
      };
    case 'fr_graphite':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #27272a 0%, #09090b 55%, #3f3f46 100%)',
          padding: '3.5px',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14), 0 4px 14px -4px rgba(0,0,0,0.75)',
        },
      };
    case 'fr_olive_tactical':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #6b7b4c 0%, #3d4829 55%, #556339 100%)',
          padding: '3.5px',
          boxShadow: '0 4px 14px -4px rgba(74,93,35,0.55)',
        },
      };
    case 'fr_navy_matte':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #1e3a5f 0%, #0b172a 55%, #274c77 100%)',
          padding: '4px',
          boxShadow: '0 4px 16px -4px rgba(30,58,95,0.65)',
        },
      };
    case 'fr_emerald_pulse':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #5c6b3c 0%, #2b3519 52%, #b59449 100%)',
          padding: '4px',
          boxShadow: '0 4px 16px -4px rgba(85,99,57,0.6)',
        },
      };
    case 'fr_neon_blue':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #60a5fa 0%, #1d4ed8 52%, #1e3a8a 100%)',
          padding: '4px',
          boxShadow: '0 4px 18px -4px rgba(37,99,235,0.58)',
        },
      };
    case 'fr_cream_gold':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #fbf7ee 0%, #e5d5b0 48%, #c9a24d 100%)',
          padding: '4px',
          boxShadow: '0 4px 18px -4px rgba(201,162,77,0.48)',
        },
      };
    case 'fr_black_silver':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #e2e8f0 0%, #0f172a 32%, #090d16 68%, #cbd5e1 100%)',
          padding: '4px',
          boxShadow: '0 6px 18px -4px rgba(148,163,184,0.45)',
        },
      };
    case 'fr_cyber_dual':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #386796 0%, #0f243d 50%, #64748b 100%)',
          padding: '4px',
          boxShadow: '0 6px 18px -4px rgba(56,103,150,0.55)',
        },
      };
    case 'fr_crystal_violet':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #1d3557 0%, #0a1628 52%, #94a3b8 100%)',
          padding: '4px',
          boxShadow: '0 6px 20px -4px rgba(29,53,87,0.68)',
        },
      };
    case 'fr_olive_command':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #4b5731 0%, #242b16 48%, #c7a24b 100%)',
          padding: '4px',
          boxShadow: '0 6px 18px -4px rgba(199,162,75,0.45)',
        },
      };
    case 'fr_golden_halo':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #fef3c7 0%, #d4a63a 50%, #785513 100%)',
          padding: '4.5px',
          boxShadow: '0 6px 22px -4px rgba(212,166,58,0.65)',
        },
        hasCrown: true,
      };
    case 'fr_black_gold':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #18181b 0%, #09090b 55%, #d4af37 100%)',
          padding: '4.5px',
          boxShadow: '0 6px 22px -4px rgba(212,175,55,0.52)',
        },
        hasCrown: true,
      };
    case 'fr_solar_flare':
      return {
        outerStyle: {
          background: 'linear-gradient(145deg, #fcf6e8 0%, #e0ba5e 45%, #8c651a 100%)',
          padding: '4.5px',
          boxShadow: '0 6px 24px -4px rgba(224,186,94,0.68)',
        },
        hasCrown: true,
      };
    case 'fr_none':
    default:
      return {
        outerStyle: {
          background: 'var(--border-strong)',
          padding: '2px',
        },
      };
  }
}

const AvatarFrameOverlaySvg: React.FC<{frameId: string}> = React.memo(({frameId}) => {
  const uid = useId().replace(/:/g, '');
  if (!frameId || frameId === 'fr_none') return null;

  switch (frameId) {
    case 'fr_silver':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[4.5%] h-[109%] w-[109%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frs-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <rect x="5" y="5" width="90" height="90" rx="23" fill="none" stroke={`url(#frs-${uid})`} strokeWidth="2.4" />
          <rect x="9.5" y="9.5" width="81" height="81" rx="19" fill="none" stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="0.9" />
          <circle cx="14.5" cy="14.5" r="1.7" fill="#f8fafc" stroke="#64748b" strokeWidth="0.8" />
          <circle cx="85.5" cy="14.5" r="1.7" fill="#f8fafc" stroke="#64748b" strokeWidth="0.8" />
          <circle cx="14.5" cy="85.5" r="1.7" fill="#f8fafc" stroke="#64748b" strokeWidth="0.8" />
          <circle cx="85.5" cy="85.5" r="1.7" fill="#f8fafc" stroke="#64748b" strokeWidth="0.8" />
          <rect x="40" y="3.6" width="20" height="2.8" rx="1.4" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
        </svg>
      );

    case 'fr_cream_ivory':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[4.5%] h-[109%] w-[109%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frci-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fcfaf4" />
              <stop offset="55%" stopColor="#e6dcc5" />
              <stop offset="100%" stopColor="#cbb994" />
            </linearGradient>
          </defs>
          <rect x="5.5" y="5.5" width="89" height="89" rx="23" fill="none" stroke={`url(#frci-${uid})`} strokeWidth="2.6" />
          <rect x="10" y="10" width="80" height="80" rx="18.5" fill="none" stroke="#b99c62" strokeOpacity="0.65" strokeWidth="0.9" />
          <line x1="42" y1="5.5" x2="58" y2="5.5" stroke="#b99c62" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="42" y1="94.5" x2="58" y2="94.5" stroke="#b99c62" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'fr_graphite':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[4.5%] h-[109%] w-[109%] pointer-events-none z-20" aria-hidden="true">
          <rect x="5.5" y="5.5" width="89" height="89" rx="22.5" fill="none" stroke="#18181b" strokeWidth="3.2" />
          <rect x="8.5" y="8.5" width="83" height="83" rx="19.5" fill="none" stroke="#71717a" strokeOpacity="0.55" strokeWidth="0.9" />
          <path d="M7 22 V13 Q7 7 13 7 H22" fill="none" stroke="#a1a1aa" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M93 22 V13 Q93 7 87 7 H78" fill="none" stroke="#a1a1aa" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M7 78 V87 Q7 93 13 93 H22" fill="none" stroke="#a1a1aa" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M93 78 V87 Q93 93 87 93 H78" fill="none" stroke="#a1a1aa" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case 'fr_olive_tactical':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[4.5%] h-[109%] w-[109%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frot-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#778a53" />
              <stop offset="55%" stopColor="#46522e" />
              <stop offset="100%" stopColor="#607040" />
            </linearGradient>
          </defs>
          <rect x="5.5" y="5.5" width="89" height="89" rx="22" fill="none" stroke={`url(#frot-${uid})`} strokeWidth="2.6" />
          <rect x="9.5" y="9.5" width="81" height="81" rx="18.5" fill="none" stroke="#c2b280" strokeOpacity="0.48" strokeWidth="0.9" />
          <rect x="3.5" y="38" width="2.8" height="24" rx="1.4" fill="#899b62" stroke="#2f381e" strokeWidth="0.6" />
          <rect x="93.7" y="38" width="2.8" height="24" rx="1.4" fill="#899b62" stroke="#2f381e" strokeWidth="0.6" />
          <line x1="45" y1="5.5" x2="55" y2="5.5" stroke="#d4c494" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="45" y1="94.5" x2="55" y2="94.5" stroke="#d4c494" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'fr_navy_matte':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[4.5%] h-[109%] w-[109%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frnm-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2c4f7c" />
              <stop offset="52%" stopColor="#0f1f38" />
              <stop offset="100%" stopColor="#1e3a5f" />
            </linearGradient>
          </defs>
          <rect x="5.5" y="5.5" width="89" height="89" rx="23" fill="none" stroke={`url(#frnm-${uid})`} strokeWidth="2.8" />
          <rect x="9.8" y="9.8" width="80.4" height="80.4" rx="18.5" fill="none" stroke="#cbd5e1" strokeOpacity="0.6" strokeWidth="0.9" />
          <rect x="36" y="4" width="28" height="3" rx="1.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.6" />
          <rect x="36" y="93" width="28" height="3" rx="1.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.6" />
        </svg>
      );

    case 'fr_emerald_pulse':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5%] h-[110%] w-[110%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frolg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#657543" />
              <stop offset="50%" stopColor="#354020" />
              <stop offset="100%" stopColor="#b89446" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="88" height="88" rx="22.5" fill="none" stroke={`url(#frolg-${uid})`} strokeWidth="2.7" />
          <rect x="10" y="10" width="80" height="80" rx="18.5" fill="none" stroke="#d4b36a" strokeOpacity="0.6" strokeWidth="0.9" />
          <path d="M9 21 V12 Q9 9 12 9 H21" fill="none" stroke="#e5c77e" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M91 21 V12 Q91 9 88 9 H79" fill="none" stroke="#e5c77e" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M9 79 V88 Q9 91 12 91 H21" fill="none" stroke="#e5c77e" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M91 79 V88 Q91 91 88 91 H79" fill="none" stroke="#e5c77e" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'fr_neon_blue':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5%] h-[110%] w-[110%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frcb-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="48%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="88" height="88" rx="23" fill="none" stroke={`url(#frcb-${uid})`} strokeWidth="2.6" />
          <rect x="10" y="10" width="80" height="80" rx="19" fill="none" stroke="#bfdbfe" strokeOpacity="0.55" strokeWidth="0.9" />
          <rect x="48.8" y="2.5" width="2.4" height="6" rx="1" fill="#dbeafe" />
          <rect x="48.8" y="91.5" width="2.4" height="6" rx="1" fill="#dbeafe" />
          <rect x="2.5" y="48.8" width="6" height="2.4" rx="1" fill="#dbeafe" />
          <rect x="91.5" y="48.8" width="6" height="2.4" rx="1" fill="#dbeafe" />
        </svg>
      );

    case 'fr_cream_gold':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5%] h-[110%] w-[110%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frcg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fdfaf2" />
              <stop offset="50%" stopColor="#e8d7b2" />
              <stop offset="100%" stopColor="#c79f42" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="88" height="88" rx="23" fill="none" stroke={`url(#frcg-${uid})`} strokeWidth="2.8" />
          <rect x="10" y="10" width="80" height="80" rx="19" fill="none" stroke="#b98e2f" strokeOpacity="0.72" strokeWidth="1" />
          <polygon points="50,3 53,6 50,9 47,6" fill="#fef3c7" stroke="#926b1c" strokeWidth="0.7" />
          <polygon points="50,91 53,94 50,97 47,94" fill="#fef3c7" stroke="#926b1c" strokeWidth="0.7" />
          <circle cx="15" cy="15" r="1.4" fill="#b98e2f" />
          <circle cx="85" cy="15" r="1.4" fill="#b98e2f" />
          <circle cx="15" cy="85" r="1.4" fill="#b98e2f" />
          <circle cx="85" cy="85" r="1.4" fill="#b98e2f" />
        </svg>
      );

    case 'fr_black_silver':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5%] h-[110%] w-[110%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frbs-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="35%" stopColor="#0f172a" />
              <stop offset="68%" stopColor="#09090b" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="88" height="88" rx="22" fill="none" stroke={`url(#frbs-${uid})`} strokeWidth="3" />
          <rect x="10.2" y="10.2" width="79.6" height="79.6" rx="18" fill="none" stroke="#e2e8f0" strokeOpacity="0.58" strokeWidth="0.9" />
          <path d="M5 24 L10 10 L24 5" fill="none" stroke="#f8fafc" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M95 76 L90 90 L76 95" fill="none" stroke="#f8fafc" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="4" y="42" width="2.8" height="16" rx="1.4" fill="#cbd5e1" />
          <rect x="93.2" y="42" width="2.8" height="16" rx="1.4" fill="#cbd5e1" />
        </svg>
      );

    case 'fr_cyber_dual':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5%] h-[110%] w-[110%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frsb-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="48%" stopColor="#1e3a5f" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="88" height="88" rx="22" fill="none" stroke={`url(#frsb-${uid})`} strokeWidth="2.8" />
          <path d="M4.5 28 V12 Q4.5 4.5 12 4.5 H28" fill="none" stroke="#93c5fd" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M95.5 28 V12 Q95.5 4.5 88 4.5 H72" fill="none" stroke="#cbd5e1" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M4.5 72 V88 Q4.5 95.5 12 95.5 H28" fill="none" stroke="#cbd5e1" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M95.5 72 V88 Q95.5 95.5 88 95.5 H72" fill="none" stroke="#93c5fd" strokeWidth="1.7" strokeLinecap="round" />
          <rect x="38" y="4" width="24" height="3" rx="1.5" fill="#0f172a" stroke="#60a5fa" strokeWidth="0.7" />
        </svg>
      );

    case 'fr_crystal_violet':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5.5%] h-[111%] w-[111%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frsp-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="45%" stopColor="#1d3557" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <rect x="6.5" y="6.5" width="87" height="87" rx="22.5" fill="none" stroke={`url(#frsp-${uid})`} strokeWidth="2.9" />
          <rect x="10.5" y="10.5" width="79" height="79" rx="18.5" fill="none" stroke="#e2e8f0" strokeOpacity="0.65" strokeWidth="0.9" />
          <path d="M42 7 L50 2.5 L58 7 L50 10 Z" fill="#e2e8f0" stroke="#1e3a5f" strokeWidth="0.8" />
          <circle cx="15" cy="15" r="1.5" fill="#93c5fd" />
          <circle cx="85" cy="15" r="1.5" fill="#93c5fd" />
          <circle cx="15" cy="85" r="1.5" fill="#93c5fd" />
          <circle cx="85" cy="85" r="1.5" fill="#93c5fd" />
        </svg>
      );

    case 'fr_olive_command':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5.5%] h-[111%] w-[111%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`froc-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#657543" />
              <stop offset="50%" stopColor="#283018" />
              <stop offset="100%" stopColor="#d4af37" />
            </linearGradient>
          </defs>
          <rect x="6.5" y="6.5" width="87" height="87" rx="22" fill="none" stroke={`url(#froc-${uid})`} strokeWidth="3" />
          <rect x="10.5" y="10.5" width="79" height="79" rx="18" fill="none" stroke="#d4af37" strokeOpacity="0.58" strokeWidth="0.9" />
          <path d="M41 8 L50 3 L59 8 L50 6.2 Z" fill="#e5c158" stroke="#3b3112" strokeWidth="0.7" />
          <rect x="3.8" y="34" width="3" height="32" rx="1.5" fill="#c7a24b" stroke="#283018" strokeWidth="0.6" />
          <rect x="93.2" y="34" width="3" height="32" rx="1.5" fill="#c7a24b" stroke="#283018" strokeWidth="0.6" />
        </svg>
      );

    case 'fr_golden_halo':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[6%] h-[112%] w-[112%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frgh-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="48%" stopColor="#d4a63a" />
              <stop offset="100%" stopColor="#7c5812" />
            </linearGradient>
          </defs>
          <rect x="7" y="7" width="86" height="86" rx="22.5" fill="none" stroke={`url(#frgh-${uid})`} strokeWidth="3" />
          <rect x="11" y="11" width="78" height="78" rx="18.5" fill="none" stroke="#451a03" strokeOpacity="0.45" strokeWidth="1" />
          <path d="M39 8.5 L43 3 L50 6 L57 3 L61 8.5 Z" fill={`url(#frgh-${uid})`} stroke="#78350f" strokeWidth="0.8" />
          <circle cx="50" cy="6.5" r="1.4" fill="#fef9c3" />
          <rect x="37" y="91" width="26" height="3" rx="1.5" fill={`url(#frgh-${uid})`} stroke="#78350f" strokeWidth="0.7" />
        </svg>
      );

    case 'fr_black_gold':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[5.5%] h-[111%] w-[111%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frbg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#856414" />
            </linearGradient>
          </defs>
          <rect x="6.5" y="6.5" width="87" height="87" rx="22" fill="none" stroke="#09090b" strokeWidth="3.6" />
          <rect x="6.5" y="6.5" width="87" height="87" rx="22" fill="none" stroke={`url(#frbg-${uid})`} strokeWidth="1.6" />
          <rect x="10.5" y="10.5" width="79" height="79" rx="18" fill="none" stroke="#d4af37" strokeOpacity="0.75" strokeWidth="0.9" />
          <path d="M9 22 V12 Q9 9 12 9 H22" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M91 22 V12 Q91 9 88 9 H78" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9 78 V88 Q9 91 12 91 H22" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M91 78 V88 Q91 91 88 91 H78" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="50,3.5 53.5,6.5 50,9.5 46.5,6.5" fill="#facc15" stroke="#451a03" strokeWidth="0.7" />
        </svg>
      );

    case 'fr_solar_flare':
      return (
        <svg viewBox="0 0 100 100" className="absolute -inset-[6%] h-[112%] w-[112%] pointer-events-none z-20" aria-hidden="true">
          <defs>
            <linearGradient id={`frsf-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fdf8ec" />
              <stop offset="45%" stopColor="#e5be5c" />
              <stop offset="100%" stopColor="#8c651a" />
            </linearGradient>
          </defs>
          <rect x="7" y="7" width="86" height="86" rx="22" fill="none" stroke={`url(#frsf-${uid})`} strokeWidth="3.1" />
          <rect x="11" y="11" width="78" height="78" rx="18" fill="none" stroke="#faf0d7" strokeOpacity="0.72" strokeWidth="1" />
          <path d="M38 9 L43 3 L50 6.5 L57 3 L62 9 Z" fill={`url(#frsf-${uid})`} stroke="#785513" strokeWidth="0.8" />
          <polygon points="50,3 52.5,6 50,9 47.5,6" fill="#fef9c3" />
          <rect x="4" y="38" width="2.8" height="24" rx="1.4" fill="#f5e7c4" stroke="#8c651a" strokeWidth="0.6" />
          <rect x="93.2" y="38" width="2.8" height="24" rx="1.4" fill="#f5e7c4" stroke="#8c651a" strokeWidth="0.6" />
          <polygon points="50,90.5 53,93.5 50,96.5 47,93.5" fill="#f5e7c4" stroke="#8c651a" strokeWidth="0.7" />
        </svg>
      );

    default:
      return null;
  }
});
AvatarFrameOverlaySvg.displayName = 'AvatarFrameOverlaySvg';

export const FramedAvatar: React.FC<{
  avatarId: string;
  frameId: string;
  sizeClass?: string;
}> = React.memo(({avatarId, frameId, sizeClass = 'h-16 w-16'}) => {
  const {outerStyle} = getFrameStyle(frameId);
  return (
    <div className={`relative shrink-0 overflow-visible ${sizeClass}`}>
      <AvatarFrameOverlaySvg frameId={frameId} />
      <div
        className="h-full w-full rounded-[22px] flex items-center justify-center relative z-10"
        style={outerStyle}
      >
        <div className="h-full w-full rounded-[18px] overflow-hidden bg-slate-950/35">
          <AvatarArtwork avatarId={avatarId} />
        </div>
      </div>
    </div>
  );
});
FramedAvatar.displayName = 'FramedAvatar';

// =========================================================
// FRAMED COLLECTIBLE CARD COMPONENT (3:4 CUTOUT + NAMEPLATE)
// 4 Sharp-Corner Tiers: Legendary (Gold), Epic (Royal Purple), Rare (Sapphire), Common (Steel)
// =========================================================

type ResolvedCardFrameTier = 'common' | 'rare' | 'epic' | 'legendary';

const CARD_FRAME_PALETTE: Record<
  ResolvedCardFrameTier,
  {
    mainStops: [string, string, string, string, string];
    innerStops: [string, string, string];
    plateStops: [string, string, string];
    recessStroke: string;
    wingAccent: string;
    jewelFill: string;
    jewelStroke: string;
    dotFill: string;
    textColor: string;
    shadow: string;
    fallbackSymbol: string;
  }
> = {
  common: {
    mainStops: ['#e2e8f0', '#94a3b8', '#64748b', '#cbd5e1', '#334155'],
    innerStops: ['#1e293b', '#f1f5f9', '#475569'],
    plateStops: ['#141c29', '#090d14', '#182230'],
    recessStroke: '#1e293b',
    wingAccent: '#cbd5e1',
    jewelFill: '#f1f5f9',
    jewelStroke: '#334155',
    dotFill: '#94a3b8',
    textColor: '#e2e8f0',
    shadow: '0 8px 20px -10px rgba(100, 116, 139, 0.42)',
    fallbackSymbol: '●',
  },
  rare: {
    mainStops: ['#bae6fd', '#0ea5e9', '#0369a1', '#7dd3fc', '#0c4a6e'],
    innerStops: ['#082f49', '#e0f2fe', '#0284c7'],
    plateStops: ['#071929', '#040e18', '#0a2236'],
    recessStroke: '#082f49',
    wingAccent: '#7dd3fc',
    jewelFill: '#e0f2fe',
    jewelStroke: '#0369a1',
    dotFill: '#38bdf8',
    textColor: '#e0f2fe',
    shadow: '0 10px 24px -10px rgba(14, 165, 233, 0.46)',
    fallbackSymbol: '▲',
  },
  epic: {
    mainStops: ['#e9d5ff', '#a855f7', '#7e22ce', '#c084fc', '#4c1d95'],
    innerStops: ['#3b0764', '#f3e8ff', '#6b21a8'],
    plateStops: ['#1a0b2e', '#0c0518', '#220e3d'],
    recessStroke: '#2e1065',
    wingAccent: '#e879f9',
    jewelFill: '#f3e8ff',
    jewelStroke: '#4c1d95',
    dotFill: '#c084fc',
    textColor: '#f3e8ff',
    shadow: '0 10px 24px -10px rgba(168, 85, 247, 0.48)',
    fallbackSymbol: '◆',
  },
  legendary: {
    mainStops: ['#fef08a', '#eab308', '#ca8a04', '#fde047', '#854d0e'],
    innerStops: ['#78350f', '#fef08a', '#b45309'],
    plateStops: ['#1f1506', '#0e0a04', '#261907'],
    recessStroke: '#451a03',
    wingAccent: '#fef08a',
    jewelFill: '#fef08a',
    jewelStroke: '#78350f',
    dotFill: '#facc15',
    textColor: '#fef3c7',
    shadow: '0 10px 28px -10px rgba(234, 179, 8, 0.54)',
    fallbackSymbol: '★',
  },
};

export const FramedCardArtwork: React.FC<{
  cardId: string;
  rarity?: CosmeticRarity;
  title?: string;
  imageSrc?: string;
  className?: string;
  size?: 'grid' | 'modal';
}> = React.memo(({cardId, rarity, title, imageSrc, className = '', size = 'grid'}) => {
  const card = CARD_BY_ID.get(cardId);
  const rawRarity = rarity ?? card?.rarity ?? 'common';
  const resolvedRarity: ResolvedCardFrameTier =
    rawRarity === 'legendary'
      ? 'legendary'
      : rawRarity === 'epic'
      ? 'epic'
      : rawRarity === 'rare' || rawRarity === 'uncommon'
      ? 'rare'
      : 'common';
  const pal = CARD_FRAME_PALETTE[resolvedRarity];
  const resolvedSrc = imageSrc ?? card?.imageSrc ?? '';
  const resolvedTitle = title ?? card?.name ?? 'کارت کلکسیونی';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const titleLen = Math.max(6, resolvedTitle.length);
  const maxCqw = size === 'modal' ? 6.2 : 5.8;
  const fittedCqw = Math.min(maxCqw, 72 / Math.max(10, titleLen * 0.56)).toFixed(2);
  const maxPx = size === 'modal' ? 14 : 11;

  return (
    <div
      className={`relative w-full aspect-[320/456] select-none overflow-hidden rounded-none ${className}`}
      style={{
        containerType: 'inline-size',
        background: `linear-gradient(135deg, ${pal.mainStops[0]} 0%, ${pal.mainStops[1]} 28%, ${pal.mainStops[2]} 55%, ${pal.mainStops[3]} 80%, ${pal.mainStops[4]} 100%)`,
        boxShadow: pal.shadow,
      }}
    >
      {/* Sharp recessed dark bevel inside outer rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{
          inset: '1.8%',
          border: `1.5px solid ${pal.recessStroke}`,
          opacity: 0.72,
        }}
      />

      {/* Layer 1: Inner 3:4 Portrait Slot with crisp inner bevel */}
      <div
        className="absolute overflow-hidden bg-slate-950"
        style={{
          left: '5.625%',
          top: '4.386%',
          width: '88.75%',
          aspectRatio: '3 / 4',
          border: `1.5px solid ${pal.innerStops[1]}`,
        }}
      >
        {resolvedSrc && !imgFailed ? (
          <img
            src={resolvedSrc}
            alt={resolvedTitle}
            loading="lazy"
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-slate-900/95">
            <span
              className="h-10 w-10 border flex items-center justify-center text-sm font-bold"
              style={{
                borderColor: pal.dotFill,
                color: pal.dotFill,
              }}
            >
              {pal.fallbackSymbol}
            </span>
          </div>
        )}
      </div>

      {/* Top Crest Ornament tailored per Tier (lightweight, zero SVG defs) */}
      <svg
        viewBox="0 0 68 18"
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 z-10"
        style={{width: '21.25%', height: '3.95%'}}
      >
        {resolvedRarity === 'legendary' && (
          <>
            <path
              d="M0 17 L10 3 L24 9 L34 0 L44 9 L58 3 L68 17 Z"
              fill={pal.mainStops[2]}
              stroke={pal.recessStroke}
              strokeWidth="1.4"
            />
            <polygon points="34,5 39,10 34,15 29,10" fill="#dc2626" stroke="#fef08a" strokeWidth="0.8" />
          </>
        )}
        {resolvedRarity === 'epic' && (
          <>
            <path
              d="M6 17 L16 4 L34 11 L52 4 L62 17 Z"
              fill={pal.mainStops[2]}
              stroke={pal.recessStroke}
              strokeWidth="1.4"
            />
            <polygon points="34,4 39,10 34,16 29,10" fill="#e879f9" stroke="#f5d0fe" strokeWidth="0.8" />
          </>
        )}
        {resolvedRarity === 'rare' && (
          <>
            <path
              d="M12 17 L22 6 L34 12 L46 6 L56 17 Z"
              fill={pal.mainStops[2]}
              stroke={pal.recessStroke}
              strokeWidth="1.3"
            />
            <polygon points="34,5 38,10 34,15 30,10" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="0.8" />
          </>
        )}
        {resolvedRarity === 'common' && (
          <>
            <rect
              x="14"
              y="5"
              width="40"
              height="10"
              fill={pal.mainStops[2]}
              stroke={pal.recessStroke}
              strokeWidth="1.2"
            />
            <rect x="29" y="8" width="10" height="4" fill="#e2e8f0" />
          </>
        )}
      </svg>

      {/* Corner Jewel Ornaments (CSS rotated squares, zero SVG) */}
      {(
        [
          {left: '2.2%', top: '1.8%'},
          {right: '2.2%', top: '1.8%'},
          {left: '2.2%', bottom: '10.6%'},
          {right: '2.2%', bottom: '10.6%'},
        ] as const
      ).map((pos, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rotate-45"
          style={{
            ...pos,
            width: '2.5%',
            aspectRatio: '1 / 1',
            backgroundColor: pal.jewelFill,
            border: `1px solid ${pal.jewelStroke}`,
          }}
        />
      ))}

      {/* Side Decorative Wing Bars */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 left-[1.2%] top-[36%] w-[1.8%] h-[19%]"
        style={{backgroundColor: pal.recessStroke, opacity: 0.65}}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 right-[1.2%] top-[36%] w-[1.8%] h-[19%]"
        style={{backgroundColor: pal.recessStroke, opacity: 0.65}}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 left-[1.6%] top-[40%] w-[1%] h-[11%]"
        style={{backgroundColor: pal.wingAccent}}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 right-[1.6%] top-[40%] w-[1%] h-[11%]"
        style={{backgroundColor: pal.wingAccent}}
      />

      {/* Dedicated Sharp-Corner Bottom Nameplate Plaque & Single-Line Title */}
      <div
        className="absolute z-20 flex items-center justify-center overflow-hidden px-3 text-center pointer-events-none"
        style={{
          left: '6.25%',
          right: '6.25%',
          top: '88.596%',
          height: '9.21%',
          background: `linear-gradient(180deg, ${pal.plateStops[0]} 0%, ${pal.plateStops[1]} 50%, ${pal.plateStops[2]} 100%)`,
          border: `1.5px solid ${pal.innerStops[1]}`,
        }}
      >
        <span
          aria-hidden="true"
          className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full"
          style={{width: '4px', height: '4px', backgroundColor: pal.dotFill}}
        />
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full"
          style={{width: '4px', height: '4px', backgroundColor: pal.dotFill}}
        />
        <span
          className="inline-block max-w-full truncate whitespace-nowrap font-semibold leading-none"
          style={{
            fontSize: `clamp(6.5px, ${fittedCqw}cqw, ${maxPx}px)`,
            color: pal.textColor,
            textShadow: '0 1px 3px rgba(0,0,0,0.95)',
          }}
        >
          {resolvedTitle}
        </span>
      </div>
    </div>
  );
});
FramedCardArtwork.displayName = 'FramedCardArtwork';

// =========================================================
// BANNER ARTWORK COMPONENT (SIMPLE GRADIENTS + UPLOADED IMAGES)
// =========================================================

const SIMPLE_BANNER_GRADIENTS: Record<string, string> = {
  bn_minimal: 'linear-gradient(135deg, #0b1120 0%, #1e293b 55%, #334155 100%)',
  bn_grad_silver: 'linear-gradient(135deg, #1e293b 0%, #475569 52%, #94a3b8 100%)',
  bn_grad_blue: 'linear-gradient(135deg, #082f49 0%, #0369a1 52%, #1d4ed8 100%)',
  bn_grad_purple: 'linear-gradient(135deg, #1e0738 0%, #5b21b6 52%, #9333ea 100%)',
};

export const BannerArtwork: React.FC<{bannerId: string; className?: string}> = React.memo(
  ({bannerId, className = 'absolute inset-0 h-full w-full'}) => {
    const item = BANNER_BY_ID.get(bannerId);
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
      setImgFailed(false);
    }, [item?.imageSrc]);

    if (item?.imageSrc && !imgFailed) {
      return (
        <img
          src={item.imageSrc}
          alt={item.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${className} object-cover select-none`}
        />
      );
    }

    const gradient =
      SIMPLE_BANNER_GRADIENTS[bannerId] ?? SIMPLE_BANNER_GRADIENTS.bn_minimal;

    return (
      <div
        aria-hidden="true"
        className={className}
        style={{background: gradient}}
      />
    );
  }
);
BannerArtwork.displayName = 'BannerArtwork';

export const AppIconArtwork: React.FC<{iconId: string; className?: string}> = React.memo(
  ({iconId, className = 'h-16 w-16'}) => {
    const item = getAppIconCosmeticById(iconId);
    return (
      <div
        className={`${className} rounded-[22%] overflow-hidden border border-white/15 shadow-lg relative select-none shrink-0`}
      >
        <img
          src={item.imageSrc}
          alt={item.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover scale-[1.36] select-none"
        />
      </div>
    );
  }
);
AppIconArtwork.displayName = 'AppIconArtwork';
