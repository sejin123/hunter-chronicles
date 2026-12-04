export const HUNTERS = {
  "jinwoo": {
    "title": "그림자 군주",
    "color": "#a487ff",
    "blurb": "시스템으로 성장하는 단검 헌터. 전직 후 쓰러뜨린 적의 그림자를 추출하고 전장에서 군단을 지휘한다.",
    "skill": "그림자 돌진",
    "skillDescription": "순간적으로 사선을 바꾸고 단검으로 일격을 가한다. 그림자 소환 후에는 지휘로 적 포위를 벌린다.",
    "weapon": "dagger",
    "resource": "mana",
    "skillIcon": "command",
    "id": "jinwoo",
    "name": "성진우",
    "portrait": "jinwoo",
    "sprite": "jinwoo"
  },
  "haein": {
    "title": "질풍의 검사",
    "color": "#ffd68a",
    "blurb": "빠른 참격과 기동력으로 빈틈을 찌른다. 연속 공격을 유지해 정예와 보스의 노출 구간을 놓치지 않는다.",
    "skill": "빛의 연참",
    "skillDescription": "전방으로 짧게 돌진해 여러 번 베고 벗어난다.",
    "weapon": "combo",
    "resource": "combo",
    "skillIcon": "combo",
    "id": "haein",
    "name": "차해인",
    "portrait": "haein",
    "sprite": "haein"
  },
  "jongin": {
    "title": "최종 병기",
    "color": "#ff835d",
    "blurb": "기본 공격으로 화상을 최대 3중첩까지 쌓는다. 자동으로 회복되는 마력 40을 써서 화상을 폭발시키고 주변 적에게 불길을 잇는다.",
    "skill": "작열 화선",
    "skillDescription": "전방에 화염 지대를 펼친다. 범위 안에 화상을 입은 적의 중첩을 폭발시켜 주변 적에게 연쇄 피해를 준다.",
    "weapon": "burn",
    "resource": "mana",
    "skillIcon": "burn",
    "id": "jongin",
    "name": "최종인",
    "portrait": "jongin",
    "sprite": "jongin"
  },
  "yoonho": {
    "title": "백호 길드장",
    "color": "#ffb974",
    "blurb": "아군이 빠져나갈 길을 만들기 위해 앞을 막아서는 근접 헌터. 공방을 이어 분노를 쌓아 야수화한다.",
    "skill": "야수화",
    "skillDescription": "분노를 사용해 잠시 발톱 공격과 이동을 강화한다.",
    "weapon": "rage",
    "resource": "rage",
    "skillIcon": "rage",
    "id": "yoonho",
    "name": "백윤호",
    "portrait": "yoonho",
    "sprite": "yoonho"
  }
};

export const CHAPTERS = {
  "jinwoo": [
    {
      "id": "jinwoo-1",
      "hunter": "jinwoo",
      "number": 1,
      "title": "이중 던전",
      "map": "double_dungeon",
      "secondaryMap": null,
      "goal": "interact",
      "brief": "동료가 빠져나갈 때까지 석상의 공격 범위를 벗어나세요. 동료가 탈출하면 북쪽 제단이 열립니다.",
      "objective": "동료의 탈출을 62초간 엄호한 뒤 신전 제단에서 시스템 제안을 수락하세요.",
      "duration": 62,
      "target": 1,
      "boss": "stone_idol",
      "bosses": [
        "stone_idol"
      ],
      "enemies": [
        "stone_guard"
      ],
      "props": [
        "shrine_statue",
        "pillar",
        "altar"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "system_key"
      ],
      "story": "double_dungeon_vow",
      "resultStory": "double_dungeon_vow",
      "dialogue": [
        {
          "speaker": "이주희",
          "portrait": "juhee",
          "text": "문은 우리가 맡을게요. 62초만 버텨요! 시선이 고정되면 멈추고, 광선이 그어지면 옆으로 피해요."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "성진우의 기록",
          "portrait": "jinwoo",
          "text": "동료들이 문을 빠져나갈 수 있도록 나는 신전에 남았다. 쓰러지기 직전, 시스템은 내게 플레이어가 되는 퀘스트를 제안했다. 그 제안을 받아들인 뒤 병원에서 눈을 떴다."
        }
      ],
      "shadows": [],
      "unlock": {
        "items": [
          "system_key"
        ],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "동료 탈출 엄호",
          "text": "62초 동안 석상의 공세에서 동료 엄호",
          "boss": "stone_idol",
          "bossCategory": "bosses",
          "duration": 62,
          "seconds": 62
        },
        {
          "type": "interact",
          "label": "시스템 제안 수락",
          "text": "신전 제단에 접근해 시스템 제안 수락",
          "actionLabel": "제단에서 시스템 제안 수락",
          "altar": true,
          "target": 1
        }
      ]
    },
    {
      "id": "jinwoo-2",
      "hunter": "jinwoo",
      "number": 2,
      "title": "인스턴트 던전",
      "map": "subway",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "승강장 양 끝에서 잡몹이 접근하고 침수 구간 중앙에서 뱀의 돌진을 피한다",
      "objective": "카사카를 처치한다",
      "duration": 35,
      "target": 1,
      "boss": "kasaka",
      "bosses": [
        "kasaka"
      ],
      "enemies": [
        "goblin",
        "wolf",
        "subway_spider"
      ],
      "props": [
        "subway_crate",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "kasaka_fang"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "카사카가 몸을 낮추면 돌진한다. 승강장 옆으로 빠져 빈틈을 노리자."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [
          "kasaka_fang"
        ],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "승강장 괴물 격파",
          "text": "승강장 괴물 격파",
          "target": 12
        },
        {
          "type": "boss",
          "label": "카사카 처치",
          "text": "카사카 처치",
          "boss": "kasaka",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-3",
      "hunter": "jinwoo",
      "number": 3,
      "title": "황동석 공격대",
      "map": "mine",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "광차 길을 따라 대피하면서 갈래마다 방패병의 진입 방향을 바꾼다",
      "objective": "황동석 공격대의 습격에서 생존한다",
      "duration": 35,
      "target": 1,
      "boss": "hwang_dongsuk",
      "bosses": [
        "hwang_dongsuk"
      ],
      "enemies": [
        "raider_blade"
      ],
      "props": [
        "ore_cart",
        "chest",
        "blue_gate",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "유진호",
          "portrait": "jinho",
          "text": "광차 길 끝까지 같이 가요. 뒤쪽 통로에서 발소리가 들려요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "광차길에서 습격 견디기",
          "text": "광차길에서 습격 견디기",
          "duration": 24,
          "seconds": 24
        },
        {
          "type": "boss",
          "label": "황동석의 공격대 격파",
          "text": "황동석의 공격대 격파",
          "boss": "hwang_dongsuk",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-4",
      "hunter": "jinwoo",
      "number": 4,
      "title": "전직 퀘스트",
      "map": "throne_room",
      "secondaryMap": null,
      "goal": "extract",
      "brief": "중앙 융단은 결투 공간으로 비우고 기사 웨이브는 기둥 옆에서 진입시킨다",
      "objective": "이그리트와 결투하고 기사들의 공세를 견딘 뒤, 그의 그림자를 직접 추출하세요. 첫 전직 시험을 마치면 군단을 편성할 수 있습니다.",
      "duration": 35,
      "target": 1,
      "boss": "igris_crimson",
      "bosses": [
        "igris_crimson"
      ],
      "enemies": [
        "knight"
      ],
      "props": [
        "pillar",
        "altar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "shadow_rune"
      ],
      "story": "job_change",
      "resultStory": "arise_igris",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "시련을 끝내고 왕좌로 돌아온다. 이제 전직의 증표를 확인할 차례다."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "일어나라. 첫 그림자는 이제 내 군단의 검이 된다."
        }
      ],
      "shadows": [
        "igris",
        "shadow_knight"
      ],
      "unlock": {
        "items": [
          "shadow_rune"
        ],
        "shadows": [
          "igris",
          "shadow_knight"
        ],
        "jobChange": true
      },
      "stages": [
        {
          "type": "boss",
          "label": "이그리트와 결투",
          "text": "이그리트와 결투",
          "boss": "igris_crimson",
          "bossCategory": "bosses"
        },
        {
          "type": "survive",
          "label": "후속 기사 시련 견디기",
          "text": "후속 기사 시련 견디기",
          "duration": 27,
          "seconds": 27
        },
        {
          "type": "extract",
          "label": "직접 이그리트 그림자 추출",
          "text": "직접 이그리트 그림자 추출",
          "target": 1
        }
      ]
    },
    {
      "id": "jinwoo-5",
      "hunter": "jinwoo",
      "number": 5,
      "title": "레드 게이트",
      "map": "red_gate",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "설원 외곽에 엄폐물과 야영 흔적을 두고 중앙의 얼음 장벽을 단계별로 연다",
      "objective": "바루카를 처치한다",
      "duration": 35,
      "target": 1,
      "boss": "baruka",
      "bosses": [
        "baruka"
      ],
      "enemies": [
        "ice_bear",
        "ice_elf"
      ],
      "props": [
        "ice_wall",
        "camp_tent",
        "red_gate",
        "chest"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "ice_dagger"
      ],
      "story": "red_gate_party",
      "resultStory": "red_gate_party",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "차가운 공기가 출구를 삼켰다. 바루카를 넘어야 여기서 나간다."
        }
      ],
      "resultDialogue": [],
      "shadows": [
        "tank",
        "iron"
      ],
      "unlock": {
        "items": [
          "ice_dagger"
        ],
        "shadows": [
          "tank",
          "iron"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "안전한 야영 경로 확보",
          "text": "안전한 야영 경로 확보",
          "duration": 26,
          "seconds": 26
        },
        {
          "type": "boss",
          "label": "바루카 처치",
          "text": "바루카 처치",
          "boss": "baruka",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-6",
      "hunter": "jinwoo",
      "number": 6,
      "title": "악마성 전반부",
      "map": "demon_castle",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "같은 뜰에서 용암 균열과 출구 방향을 바꾸며 층의 차이를 만든다",
      "objective": "악마성의 등반 구간을 돌파한다",
      "duration": 35,
      "target": 1,
      "boss": "metus",
      "bosses": [
        "cerberus",
        "vulcan",
        "metus"
      ],
      "enemies": [
        "knight",
        "demon_sentry"
      ],
      "props": [
        "demon_brazier",
        "altar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "greed_orb"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "위층으로 통하는 길을 막은 세 파수꾼부터 쓰러뜨린다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [
          "greed_orb"
        ],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "boss",
          "label": "입구 파수꾼 켈베로스 처치",
          "text": "입구 파수꾼 켈베로스 처치",
          "boss": "cerberus",
          "bossCategory": "bosses"
        },
        {
          "type": "boss",
          "label": "중층의 볼칸 격파",
          "text": "중층의 볼칸 격파",
          "boss": "vulcan",
          "bossCategory": "bosses"
        },
        {
          "type": "boss",
          "label": "상층으로 가는 길의 메투스 격파",
          "text": "상층으로 가는 길의 메투스 격파",
          "boss": "metus",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-7",
      "hunter": "jinwoo",
      "number": 7,
      "title": "헌터스 길드 던전",
      "map": "orc_sanctum",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "북쪽 제단 전방에 접근로를 두고 양 옆 토템 사이로 호위병이 진입한다",
      "objective": "카르갈간을 처치한다",
      "duration": 35,
      "target": 1,
      "boss": "kargalgan",
      "bosses": [
        "kargalgan"
      ],
      "enemies": [
        "high_orc",
        "orc_axeman"
      ],
      "props": [
        "altar",
        "pillar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": "tusk_awakens",
      "resultStory": "tusk_awakens",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "주술사가 제단에 닿기 전에 호위부터 걷어낸다."
        }
      ],
      "resultDialogue": [],
      "shadows": [
        "tusk",
        "shadow_mage"
      ],
      "unlock": {
        "items": [],
        "shadows": [
          "tusk",
          "shadow_mage"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "제단 앞의 호위 오크 격파",
          "text": "제단 앞의 호위 오크 격파",
          "target": 13
        },
        {
          "type": "boss",
          "label": "카르갈간 처치",
          "text": "카르갈간 처치",
          "boss": "kargalgan",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-8",
      "hunter": "jinwoo",
      "number": 8,
      "title": "악마성 최상층",
      "map": "demon_summit",
      "secondaryMap": "demon_castle",
      "goal": "boss",
      "brief": "뜰에서 정상으로 이어지는 동안 좁은 길을 쓰고 정상 중앙은 돌진 간격을 위해 넓게 비운다",
      "objective": "바란을 처치한다",
      "duration": 35,
      "target": 1,
      "boss": "baran",
      "bosses": [
        "baran"
      ],
      "enemies": [
        "knight",
        "demon_sentry"
      ],
      "props": [
        "demon_brazier",
        "war_crystal",
        "pillar",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion",
        "elixir"
      ],
      "story": "kaisel_flight",
      "resultStory": "kaisel_flight",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "정상에 닿았다. 바란과 결판을 내면 이 등반도 끝난다."
        }
      ],
      "resultDialogue": [],
      "shadows": [
        "kaisel"
      ],
      "unlock": {
        "items": [
          "elixir"
        ],
        "shadows": [
          "kaisel"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "악마성 정상 도달",
          "text": "악마성 정상 도달"
        },
        {
          "type": "boss",
          "label": "바란 처치",
          "text": "바란 처치",
          "boss": "baran",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-9",
      "hunter": "jinwoo",
      "number": 9,
      "title": "제주도 레이드",
      "map": "insect_hive",
      "secondaryMap": "jeju_coast",
      "goal": "escort",
      "brief": "해안 진입 뒤 굴 중심에서 보스와 대치하며 측면 통로는 소환수가 증원을 막게 한다",
      "objective": "개미왕을 격파하고 구조 대상의 안전을 확인한다",
      "duration": 35,
      "target": 1,
      "boss": "ant_king",
      "bosses": [
        "ant_king"
      ],
      "enemies": [
        "soldier_ant",
        "ant_guard"
      ],
      "props": [
        "egg_cluster",
        "pillar",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": "beru_joins",
      "resultStory": "beru_joins",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "먼저 부상자에게 도달한다. 군단은 측면의 개미를 막아라."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "부상자부터 안전한 곳으로. 이 전투는 구출이 끝나야 끝난다."
        }
      ],
      "shadows": [
        "beru"
      ],
      "unlock": {
        "items": [],
        "shadows": [
          "beru"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "부상당한 공격대에 도달",
          "text": "부상당한 공격대에 도달"
        },
        {
          "type": "defend",
          "label": "측면 통로의 증원 차단",
          "text": "측면 통로의 증원 차단",
          "duration": 20,
          "seconds": 20
        },
        {
          "type": "boss",
          "label": "개미왕 처치",
          "text": "개미왕 처치",
          "boss": "ant_king",
          "bossCategory": "bosses"
        },
        {
          "type": "escort",
          "label": "구조 대상 안전 확인",
          "text": "구조 대상 안전 확인",
          "target": 1
        }
      ]
    },
    {
      "id": "jinwoo-10",
      "hunter": "jinwoo",
      "number": 10,
      "title": "이중 던전 재방문",
      "map": "double_dungeon",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "첫 장의 석상 자리를 기준점으로 재사용하고 중앙 제단 주변으로 전투 공간을 좁힌다",
      "objective": "설계자를 처치한다",
      "duration": 35,
      "target": 1,
      "boss": "architect",
      "bosses": [
        "architect"
      ],
      "enemies": [
        "knight",
        "stone_guard"
      ],
      "props": [
        "shrine_statue",
        "pillar",
        "altar",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "그때의 석상과 같은 방이다. 이번에는 시스템을 만든 자를 마주한다."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "그림자 군단 기록",
          "portrait": "jinwoo",
          "text": "지마는 제주도 레이드 이후 기사단 길드와 함께 공략한 부산 던전의 나가 우두머리에서 추출한 그림자다. 이중 던전으로 돌아오기 전에 이미 군단에 합류했다."
        }
      ],
      "shadows": [
        "shadow_infantry",
        "jima"
      ],
      "unlock": {
        "items": [],
        "shadows": [
          "shadow_infantry",
          "jima"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "다시 움직이는 석상 버티기",
          "text": "다시 움직이는 석상 버티기",
          "duration": 24,
          "seconds": 24
        },
        {
          "type": "boss",
          "label": "설계자 처치",
          "text": "설계자 처치",
          "boss": "architect",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-11",
      "hunter": "jinwoo",
      "number": 11,
      "title": "일본 게이트 사태",
      "map": "japan_gate",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "차량과 거대 발자국 사이에 서로 떨어진 전투 구획을 마련한다",
      "objective": "거인 군단을 격파한다",
      "duration": 35,
      "target": 1,
      "boss": "giant",
      "bosses": [
        "giant"
      ],
      "enemies": [],
      "props": [
        "blue_gate",
        "barricade",
        "war_crystal",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "거인들이 광장 안으로 들어왔다. 대피로를 확보하면서 앞으로 나아간다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "boss",
          "label": "광장의 선봉 거인 격파",
          "text": "광장의 선봉 거인 격파",
          "boss": "giant",
          "bossCategory": "bosses"
        },
        {
          "type": "boss",
          "label": "후발 거인 격파",
          "text": "후발 거인 격파",
          "boss": "giant",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-12",
      "hunter": "jinwoo",
      "number": 12,
      "title": "군주 전쟁",
      "map": "monarch_battlefield",
      "secondaryMap": "urban_ruins",
      "goal": "boss",
      "brief": "결정 잔해 너머의 적 진입 방향을 차례로 바꾸고 군주 본체 아트는 별도로 지정한다",
      "objective": "군주 측의 공세를 돌파한다",
      "duration": 35,
      "target": 1,
      "boss": "frost_monarch",
      "bosses": [
        "beast_monarch",
        "plague_monarch",
        "frost_monarch"
      ],
      "enemies": [
        "ice_elf",
        "high_orc"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "한 곳에서 오래 싸우면 포위된다. 군단을 나눠 전면을 밀어낸다."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "그림자 군단 기록",
          "portrait": "jinwoo",
          "text": "군주들과 싸우기 전, 미국에서 황동수가 유진호를 납치했다. 진우가 유진호를 구해낸 사건 뒤 황동수의 그림자가 그리드라는 이름으로 군단에 합류했다."
        }
      ],
      "shadows": [
        "bellion",
        "greed"
      ],
      "unlock": {
        "items": [],
        "shadows": [
          "bellion",
          "greed"
        ],
        "jobChange": false
      },
      "stages": [
        {
          "type": "boss",
          "label": "야수의 군주 격파",
          "text": "야수의 군주 격파",
          "boss": "beast_monarch",
          "bossCategory": "bosses"
        },
        {
          "type": "boss",
          "label": "역병의 군주 격파",
          "text": "역병의 군주 격파",
          "boss": "plague_monarch",
          "bossCategory": "bosses"
        },
        {
          "type": "boss",
          "label": "혹한의 군주 격파",
          "text": "혹한의 군주 격파",
          "boss": "frost_monarch",
          "bossCategory": "bosses"
        }
      ]
    },
    {
      "id": "jinwoo-13",
      "hunter": "jinwoo",
      "number": 13,
      "title": "최종 전쟁",
      "map": "monarch_battlefield",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "전장 외곽의 엄폐 사이를 순환할 수 있게 하고 중앙 도로는 브레스 위험 구간으로 둔다",
      "objective": "안타레스를 격파한다",
      "duration": 35,
      "target": 1,
      "boss": "antares",
      "bosses": [
        "antares"
      ],
      "enemies": [
        "demon_sentry"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": "monarch_finale",
      "resultStory": "monarch_finale",
      "dialogue": [
        {
          "speaker": "성진우",
          "portrait": "jinwoo",
          "text": "안타레스의 숨결이 끝나는 순간이 유일한 틈이다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "안타레스의 브레스 견디기",
          "text": "안타레스의 브레스 견디기",
          "boss": "antares",
          "bossCategory": "bosses",
          "duration": 20,
          "seconds": 20
        },
        {
          "type": "boss",
          "label": "안타레스 격파",
          "text": "안타레스 격파",
          "boss": "antares",
          "bossCategory": "bosses"
        }
      ]
    }
  ],
  "haein": [
    {
      "id": "haein-1",
      "hunter": "haein",
      "number": 1,
      "title": "S급 헌터의 시작",
      "map": "guild_training",
      "secondaryMap": null,
      "goal": "trial",
      "brief": "길드 도장에서 표적을 정리하고 장착한 전술기로 공격 각도를 잡으세요.",
      "objective": "훈련 표적 10기 처치 · 장착한 전술기 1회 사용",
      "duration": 35,
      "target": 10,
      "boss": null,
      "bosses": [],
      "enemies": [
        "knight"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "표식 안으로 파고들어 열 기를 정리하죠. 도중에 전술기를 한 번 사용해 검을 뻗을 자리를 잡겠어요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "훈련 표적 10기 처치",
          "text": "훈련 표적 10기 처치",
          "target": 10,
          "requiredAction": "e"
        }
      ]
    },
    {
      "id": "haein-2",
      "hunter": "haein",
      "number": 2,
      "title": "헌터스 길드 입단",
      "map": "guild_training",
      "secondaryMap": null,
      "goal": "trial",
      "brief": "훈련용 구획을 좁혀 접근 공격을 유도하고 다음 구획은 회피 성공 후 연다",
      "objective": "길드 입단 시험을 통과한다",
      "duration": 35,
      "target": 13,
      "boss": null,
      "bosses": [],
      "enemies": [
        "knight",
        "goblin"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "공격의 빈틈 사이에 길이 열릴 겁니다. 다음 구획으로 이어가세요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "이동 후 정예 공격 타이밍 맞추기",
          "text": "이동 후 정예 공격 타이밍 맞추기",
          "target": 13
        }
      ]
    },
    {
      "id": "haein-3",
      "hunter": "haein",
      "number": 3,
      "title": "길드 공략 작전",
      "map": "orc_sanctum",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "토템을 돌아 접근하는 두 경로를 두고 정예를 중앙 측면으로 유도한다",
      "objective": "A급 던전의 정예를 격파한다",
      "duration": 35,
      "target": 16,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc"
      ],
      "props": [
        "altar",
        "pillar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "토템 사이는 돌아 들어갈 수 있겠어. 정예부터 끊는다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "A급 던전 정예 무리 처치",
          "text": "A급 던전 정예 무리 처치",
          "target": 16
        }
      ]
    },
    {
      "id": "haein-4",
      "hunter": "haein",
      "number": 4,
      "title": "하이 오크 사건",
      "map": "orc_sanctum",
      "secondaryMap": "mine",
      "goal": "escort",
      "brief": "광차길 끝에서 조사 후 제단 옆 통로로 돌아오는 호위 동선을 둔다",
      "objective": "던전 내부를 조사하고 고립된 헌터를 구조한다",
      "duration": 35,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc",
        "orc_axeman"
      ],
      "props": [
        "altar",
        "pillar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "막다른 제단 쪽에 헌터들이 남아 있어. 합류해서 출구로 돌아가자."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "고립 헌터 위치 찾기",
          "text": "고립 헌터 위치 찾기"
        },
        {
          "type": "escort",
          "label": "내부 헌터 보호 및 탈출",
          "text": "내부 헌터 보호 및 탈출",
          "target": 1
        }
      ]
    },
    {
      "id": "haein-5",
      "hunter": "haein",
      "number": 5,
      "title": "제주도 레이드 준비",
      "map": "jeju_coast",
      "secondaryMap": "guild_training",
      "goal": "wave",
      "brief": "도장 표적 배치를 해안의 현무암 엄폐물 사이 실전 동선으로 반복한다",
      "objective": "전투 훈련을 마치고 해안 선발 개미를 토벌한다",
      "duration": 35,
      "target": 15,
      "boss": null,
      "bosses": [],
      "enemies": [
        "soldier_ant"
      ],
      "props": [
        "jeju_rock",
        "barricade",
        "rescue_beacon",
        "camp_tent"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "해안 암석 사이로 들어오면 개미를 한 무리씩 끊어낼 수 있어."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "해안 진입 전 훈련 완료",
          "text": "해안 진입 전 훈련 완료",
          "target": 10
        },
        {
          "type": "wave",
          "label": "선발 개미 토벌",
          "text": "선발 개미 토벌",
          "target": 15
        }
      ]
    },
    {
      "id": "haein-6",
      "hunter": "haein",
      "number": 6,
      "title": "제주도 레이드",
      "map": "insect_hive",
      "secondaryMap": "jeju_coast",
      "goal": "survive",
      "brief": "해안 표식에서 둥지로 진입해 여왕 약점을 노리고 최종 집결점에서 기습이 발생하고 구조 시퀀스로 전환한다",
      "objective": "개미 여왕을 격파하고 개미왕 기습 뒤 아군의 구조가 시작될 때까지 생존한다",
      "duration": 26,
      "target": 1,
      "boss": "ant_queen",
      "bosses": [
        "ant_queen",
        "ant_king"
      ],
      "enemies": [
        "soldier_ant",
        "ant_guard"
      ],
      "props": [
        "egg_cluster",
        "pillar",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": "jeju_raid",
      "resultStory": "jeju_raid",
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "여왕을 쓰러뜨리고 집결한다. 여기엔 아직 더 강한 마력이 있어."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "아직 끝나지 않았어. 뒤를 조심해!"
        }
      ],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "해안 집결 표식 확인",
          "text": "해안 집결 표식 확인"
        },
        {
          "type": "wave",
          "label": "개미굴 정예 저지",
          "text": "개미굴 정예 저지",
          "target": 12
        },
        {
          "type": "boss",
          "label": "개미 여왕 처치",
          "text": "개미 여왕 처치",
          "boss": "ant_queen",
          "bossCategory": "bosses"
        },
        {
          "type": "survive",
          "label": "개미왕 기습 뒤 지원까지 생존",
          "text": "개미왕 기습 뒤 지원까지 생존",
          "boss": "ant_king",
          "bossCategory": "bosses",
          "duration": 26,
          "seconds": 26
        }
      ]
    },
    {
      "id": "haein-7",
      "hunter": "haein",
      "number": 7,
      "title": "그림자 군단과의 대련",
      "map": "guild_training",
      "secondaryMap": null,
      "goal": "boss",
      "brief": "중앙 시작 위치는 같게 두고 상대별 추격 거리와 가동 구역을 바꾼다",
      "objective": "이그리트와 베르의 대련 과제를 충족한다",
      "duration": 35,
      "target": 1,
      "boss": "beru",
      "bosses": [
        "igris",
        "beru"
      ],
      "enemies": [],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": "haein_challenge",
      "resultStory": "haein_challenge",
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "속도가 다른 두 상대를 같은 리듬으로 상대할 수는 없어."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "boss",
          "label": "이그리트 대련",
          "text": "이그리트 대련",
          "boss": "igris",
          "bossCategory": "shadows"
        },
        {
          "type": "boss",
          "label": "베르 대련",
          "text": "베르 대련",
          "boss": "beru",
          "bossCategory": "shadows"
        }
      ]
    },
    {
      "id": "haein-8",
      "hunter": "haein",
      "number": 8,
      "title": "이중 던전 구조 작전",
      "map": "double_dungeon",
      "secondaryMap": null,
      "goal": "checkpoint",
      "brief": "기둥으로 공격 시야를 끊으며 수색하고 구출 지점을 시작 위치의 반대편에 둔다",
      "objective": "석상 공세를 견디며 성진우에게 도달한다",
      "duration": 35,
      "target": 1,
      "boss": "stone_idol",
      "bosses": [
        "stone_idol"
      ],
      "enemies": [
        "stone_guard"
      ],
      "props": [
        "shrine_statue",
        "pillar",
        "altar",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "고건희",
          "portrait": "gunhee",
          "text": "팀은 바깥에서 대기합니다. 내부 상황을 확인하고 안전하게 돌아오십시오."
        },
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "석상의 시선이 겹치지 않는 순간에 건너가자. 성진우가 안쪽에 있어."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "survive",
          "label": "석상 공세 견디기",
          "text": "석상 공세 견디기",
          "boss": "stone_idol",
          "bossCategory": "bosses",
          "duration": 24,
          "seconds": 24
        },
        {
          "type": "checkpoint",
          "label": "성진우가 있는 내부 구역 도달",
          "text": "성진우가 있는 내부 구역 도달"
        }
      ]
    },
    {
      "id": "haein-9",
      "hunter": "haein",
      "number": 9,
      "title": "군주 침공",
      "map": "urban_ruins",
      "secondaryMap": "monarch_battlefield",
      "goal": "defend",
      "brief": "교차로 양옆에서 증원이 접근하고 민간인은 차량 사이 지정 경로를 탄다",
      "objective": "민간인과 헌터가 안전 구역에 도달할 때까지 방어한다",
      "duration": 24,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc",
        "ice_elf"
      ],
      "props": [
        "blue_gate",
        "barricade",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "민간인이 교차로를 건널 때까지 여기서 적을 끊는다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "escort",
          "label": "민간인 보호하며 이동",
          "text": "민간인 보호하며 이동",
          "target": 1
        },
        {
          "type": "defend",
          "label": "대피 완료까지 후방 방어",
          "text": "대피 완료까지 후방 방어",
          "duration": 24,
          "seconds": 24
        }
      ]
    },
    {
      "id": "haein-10",
      "hunter": "haein",
      "number": 10,
      "title": "최후의 검",
      "map": "monarch_battlefield",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "안쪽 방어점을 고정하고 외곽 정예 접근로를 바꾸며 검술로 위협 대상을 차단하게 한다",
      "objective": "최종 방어선의 거점을 유지한다",
      "duration": 35,
      "target": 14,
      "boss": null,
      "bosses": [],
      "enemies": [
        "knight",
        "high_orc"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "차해인",
          "portrait": "haein",
          "text": "이 선이 무너지면 후방이 열린다. 접근하는 적부터 막자."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "defend",
          "label": "최후 거점 사수",
          "text": "최후 거점 사수",
          "duration": 36,
          "seconds": 36
        },
        {
          "type": "wave",
          "label": "근접 돌파 저지",
          "text": "근접 돌파 저지",
          "target": 14
        }
      ]
    }
  ],
  "jongin": [
    {
      "id": "jongin-1",
      "hunter": "jongin",
      "number": 1,
      "title": "최종 병기의 탄생",
      "map": "guild_training",
      "secondaryMap": null,
      "goal": "trial",
      "brief": "표적을 각기 다른 간격에 배치해 마력 순환과 연쇄 범위를 시험한다",
      "objective": "훈련 표적 12기를 처치하고 불이 붙은 표적의 화상을 한 번 폭발시키세요.",
      "duration": 35,
      "target": 12,
      "boss": null,
      "bosses": [],
      "enemies": [
        "goblin",
        "knight"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "한 표적에 불을 붙이고, 나머지와 거리가 좁혀질 때 터뜨리면 됩니다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "훈련 표적 처치",
          "text": "훈련 표적 처치",
          "target": 12,
          "burnBurst": true
        }
      ]
    },
    {
      "id": "jongin-2",
      "hunter": "jongin",
      "number": 2,
      "title": "헌터스 길드",
      "map": "guild_training",
      "secondaryMap": "orc_sanctum",
      "goal": "wave",
      "brief": "도장에서는 밀집 표적을 쓰고 실전 제단에서는 분산된 적을 유도해 뭉치게 한다",
      "objective": "길드 공격대 훈련과 첫 공략을 완료한다",
      "duration": 35,
      "target": 14,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "실전에선 적이 스스로 모이지 않습니다. 통로를 이용해 흐름을 만드세요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "훈련 공격대의 밀집 표적 정리",
          "text": "훈련 공격대의 밀집 표적 정리",
          "target": 14
        }
      ]
    },
    {
      "id": "jongin-3",
      "hunter": "jongin",
      "number": 3,
      "title": "대규모 던전 공략",
      "map": "orc_sanctum",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "제단 전방의 넓은 화력 구간을 중심으로 양쪽 진입로를 번갈아 연다",
      "objective": "대규모 몬스터 웨이브를 섬멸한다",
      "duration": 35,
      "target": 26,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc",
        "goblin"
      ],
      "props": [
        "altar",
        "pillar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "첫 무리는 잠시 흘려보내죠. 양쪽 증원이 겹칠 때 한꺼번에 태웁니다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "양쪽 진입로의 대규모 웨이브 섬멸",
          "text": "양쪽 진입로의 대규모 웨이브 섬멸",
          "target": 26
        }
      ]
    },
    {
      "id": "jongin-4",
      "hunter": "jongin",
      "number": 4,
      "title": "레드 게이트 사건",
      "map": "urban_ruins",
      "secondaryMap": null,
      "goal": "interact",
      "brief": "도시 외곽 통제선과 임시 지원 지점만 배치해 외부 임무를 표현한다",
      "objective": "게이트 외부를 조사하고 지원 체크포인트에 도달한다",
      "duration": 35,
      "target": 2,
      "boss": null,
      "bosses": [],
      "enemies": [],
      "props": [
        "blue_gate",
        "barricade",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "게이트 내부와 연락이 끊겼습니다. 바깥 통제선과 지원 지점을 점검하죠."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "레드 게이트 외부 상황 확인",
          "text": "레드 게이트 외부 상황 확인"
        },
        {
          "type": "interact",
          "label": "외부 지원 지점 확보",
          "text": "외부 지원 지점 확보",
          "target": 2
        }
      ]
    },
    {
      "id": "jongin-5",
      "hunter": "jongin",
      "number": 5,
      "title": "헌터스 길드의 위기",
      "map": "orc_sanctum",
      "secondaryMap": "urban_ruins",
      "goal": "defend",
      "brief": "제단 뒤 고립 지점과 도시 쪽 출구를 잇고 마지막 증원을 병목에 모은다",
      "objective": "고립 공격대를 구출하고 게이트 출구를 방어한다",
      "duration": 28,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc",
        "orc_axeman"
      ],
      "props": [
        "altar",
        "pillar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "퇴로를 막은 적을 걷어내고 공격대의 마지막 인원까지 확인합니다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "escort",
          "label": "고립 공격대 탈출 지원",
          "text": "고립 공격대 탈출 지원",
          "target": 1
        },
        {
          "type": "defend",
          "label": "게이트 출구 방어",
          "text": "게이트 출구 방어",
          "duration": 28,
          "seconds": 28
        }
      ]
    },
    {
      "id": "jongin-6",
      "hunter": "jongin",
      "number": 6,
      "title": "제주도 레이드 준비",
      "map": "jeju_coast",
      "secondaryMap": "guild_training",
      "goal": "wave",
      "brief": "해안 방벽 앞 부채꼴 진입과 도장 직선 표적을 교차 배치한다",
      "objective": "개미 군단 대응 훈련에서 지정 웨이브를 처리한다",
      "duration": 35,
      "target": 20,
      "boss": null,
      "bosses": [],
      "enemies": [
        "soldier_ant"
      ],
      "props": [
        "jeju_rock",
        "barricade",
        "rescue_beacon",
        "camp_tent"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "개미가 방벽을 넘기 전에 불길을 옮깁니다. 다음 파를 위한 마력은 남겨 두죠."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "봉쇄 훈련 표적 12기 처치",
          "text": "봉쇄 훈련 표적 12기 처치",
          "target": 12,
          "requiredAction": "w"
        },
        {
          "type": "wave",
          "label": "개미 군단 대응 웨이브 섬멸",
          "text": "개미 군단 대응 웨이브 섬멸",
          "target": 20
        }
      ]
    },
    {
      "id": "jongin-7",
      "hunter": "jongin",
      "number": 7,
      "title": "제주도 레이드",
      "map": "insect_hive",
      "secondaryMap": "jeju_coast",
      "goal": "escort",
      "brief": "교차 통로를 먼저 열고 여러 진입로의 개미를 모아 막은 뒤 마지막 NPC가 나갈 때까지 유지한다",
      "objective": "개미 증원 웨이브를 섬멸하고 지정 아군의 이탈을 확보한다",
      "duration": 35,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "soldier_ant",
        "ant_guard"
      ],
      "props": [
        "egg_cluster",
        "pillar",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": "jongin_fireline",
      "resultStory": "jongin_fireline",
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "내가 교차 통로를 맡겠습니다. 대원들은 내가 열어 준 길로 빠져나가세요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "interact",
          "label": "교차 통로 두 곳 개방",
          "text": "교차 통로 두 곳 개방",
          "target": 2
        },
        {
          "type": "wave",
          "label": "개미 증원 섬멸",
          "text": "개미 증원 섬멸",
          "target": 22
        },
        {
          "type": "checkpoint",
          "label": "철수로 개방",
          "text": "철수로 개방"
        },
        {
          "type": "escort",
          "label": "지정 아군의 이탈 확보",
          "text": "지정 아군의 이탈 확보",
          "target": 1
        }
      ]
    },
    {
      "id": "jongin-8",
      "hunter": "jongin",
      "number": 8,
      "title": "게이트의 대규모 발생",
      "map": "urban_ruins",
      "secondaryMap": null,
      "goal": "defend",
      "brief": "교차로 서로 마주 보는 두 끝을 활성화해 원거리 화력 배분을 유도한다",
      "objective": "동시에 열린 게이트의 웨이브를 막아 도시를 지킨다",
      "duration": 25,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "goblin",
        "high_orc"
      ],
      "props": [
        "blue_gate",
        "barricade",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "동시에 열린 두 게이트를 번갈아 막습니다. 무리를 한쪽으로 몰아야 합니다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "동시 개방된 도시 게이트의 적 섬멸",
          "text": "동시 개방된 도시 게이트의 적 섬멸",
          "target": 22
        },
        {
          "type": "defend",
          "label": "도시 교차로 방어",
          "text": "도시 교차로 방어",
          "duration": 25,
          "seconds": 25
        }
      ]
    },
    {
      "id": "jongin-9",
      "hunter": "jongin",
      "number": 9,
      "title": "군주 침공",
      "map": "monarch_battlefield",
      "secondaryMap": "urban_ruins",
      "goal": "wave",
      "brief": "결정 잔해 사이 좁은 길에서 압축 웨이브와 넓게 퍼진 웨이브를 번갈아 배치한다",
      "objective": "대규모 공세에서 도시 방어 지점을 유지한다",
      "duration": 35,
      "target": 26,
      "boss": null,
      "bosses": [],
      "enemies": [
        "ice_elf",
        "high_orc"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "도시 쪽 방어점이 밀리고 있습니다. 좁은 구간에 증원을 몰아 태우죠."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "defend",
          "label": "도시 대피로 사수",
          "text": "도시 대피로 사수",
          "duration": 30,
          "seconds": 30
        },
        {
          "type": "wave",
          "label": "대규모 후속 공세 섬멸",
          "text": "대규모 후속 공세 섬멸",
          "target": 26
        }
      ]
    },
    {
      "id": "jongin-10",
      "hunter": "jongin",
      "number": 10,
      "title": "최종 병기",
      "map": "monarch_battlefield",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "전장 중앙 방어 거점을 고정하고 외곽 접근로 수를 후반에 늘린다",
      "objective": "최후 방어선에서 마지막 웨이브를 섬멸한다",
      "duration": 35,
      "target": 30,
      "boss": null,
      "bosses": [],
      "enemies": [
        "knight",
        "high_orc"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion",
        "mana_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "최종인",
          "portrait": "jongin",
          "text": "마지막 방어선입니다. 이번 파가 끝날 때까지 자리를 비우지 않습니다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "defend",
          "label": "최후 방어선 버티기",
          "text": "최후 방어선 버티기",
          "duration": 36,
          "seconds": 36
        },
        {
          "type": "wave",
          "label": "최후 증원 섬멸",
          "text": "최후 증원 섬멸",
          "target": 30
        }
      ]
    }
  ],
  "yoonho": [
    {
      "id": "yoonho-1",
      "hunter": "yoonho",
      "number": 1,
      "title": "백호의 각성",
      "map": "beast_cavern",
      "secondaryMap": null,
      "goal": "trial",
      "brief": "바깥 동굴에서 추격 적을 만나고 안쪽 원형 공터에서 변신 타이밍을 시험한다",
      "objective": "추격하는 짐승 10마리를 처치하고 돌파 전술기를 한 번 사용하세요.",
      "duration": 35,
      "target": 10,
      "boss": null,
      "bosses": [],
      "enemies": [
        "wolf"
      ],
      "props": [
        "camp_tent",
        "altar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "놈이 돌진해 온다. 발을 물리지 말고, 몸이 달아오르는 순간을 잡는다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "추격하는 짐승 10마리 처치",
          "text": "추격하는 짐승 10마리 처치",
          "target": 10,
          "requiredAction": "e"
        }
      ]
    },
    {
      "id": "yoonho-2",
      "hunter": "yoonho",
      "number": 2,
      "title": "백호 길드 창설",
      "map": "guild_training",
      "secondaryMap": "beast_cavern",
      "goal": "wave",
      "brief": "훈련 구역에서 방어를 익힌 후 동굴 좁은 입구에서 적의 접근을 끊는다",
      "objective": "길드원 훈련을 완료하고 첫 던전을 공략한다",
      "duration": 35,
      "target": 14,
      "boss": null,
      "bosses": [],
      "enemies": [
        "wolf",
        "knight"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "공격대가 지나갈 수 있도록 동굴 입구부터 비우자."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "defend",
          "label": "훈련 공격대 보호",
          "text": "훈련 공격대 보호",
          "duration": 18,
          "seconds": 18
        },
        {
          "type": "wave",
          "label": "동굴 입구 적 무리 격파",
          "text": "동굴 입구 적 무리 격파",
          "target": 14
        }
      ]
    },
    {
      "id": "yoonho-3",
      "hunter": "yoonho",
      "number": 3,
      "title": "백호 길드 훈련",
      "map": "guild_training",
      "secondaryMap": null,
      "goal": "defend",
      "brief": "도장 중앙의 대피 동선과 측면 적 동선을 교차시켜 근접 차단을 유도한다",
      "objective": "신입 헌터들이 대피를 마칠 때까지 보호한다",
      "duration": 22,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "goblin",
        "knight"
      ],
      "props": [
        "guild_dummy",
        "barricade",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "신입들이 전부 나갈 때까지 이 통로를 지킨다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "escort",
          "label": "신입 헌터의 지정 대피 경로 확보",
          "text": "신입 헌터의 지정 대피 경로 확보",
          "target": 1
        },
        {
          "type": "defend",
          "label": "대피로를 정리할 때까지 방어",
          "text": "대피로를 정리할 때까지 방어",
          "duration": 22,
          "seconds": 22
        }
      ]
    },
    {
      "id": "yoonho-4",
      "hunter": "yoonho",
      "number": 4,
      "title": "레드 게이트 사건",
      "map": "urban_ruins",
      "secondaryMap": null,
      "goal": "escort",
      "brief": "차량을 엄폐물로 두고 외부 통제선과 구호 집결 구역을 분리한다",
      "objective": "게이트 외부에서 구조 대상을 집결점으로 인도한다",
      "duration": 35,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [],
      "props": [
        "blue_gate",
        "barricade",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "안으로 들어갈 수 없다면 바깥의 사람부터 챙겨야지. 집결지로 안내한다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "게이트 바깥 구호 지점 도달",
          "text": "게이트 바깥 구호 지점 도달"
        },
        {
          "type": "escort",
          "label": "구조 대상 집결시키기",
          "text": "구조 대상 집결시키기",
          "target": 1
        }
      ]
    },
    {
      "id": "yoonho-5",
      "hunter": "yoonho",
      "number": 5,
      "title": "야수의 본능",
      "map": "beast_cavern",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "발자국은 골짜기 양측을 지나 원형 저지 공간으로 이어지게 한다",
      "objective": "대형 야수형 적을 추적해 저지한다",
      "duration": 35,
      "target": 12,
      "boss": null,
      "bosses": [],
      "enemies": [
        "wolf",
        "ice_bear"
      ],
      "props": [
        "camp_tent",
        "altar",
        "chest",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "발자국이 새 거다. 넓은 곳에서 놈을 몰아세운다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "발자국을 따라 대형 몬스터 발견",
          "text": "발자국을 따라 대형 몬스터 발견"
        },
        {
          "type": "wave",
          "label": "대형 야수와 호위 무리 저지",
          "text": "대형 야수와 호위 무리 저지",
          "target": 12
        }
      ]
    },
    {
      "id": "yoonho-6",
      "hunter": "yoonho",
      "number": 6,
      "title": "제주도 레이드 준비",
      "map": "jeju_coast",
      "secondaryMap": "guild_training",
      "goal": "defend",
      "brief": "해안 방벽 뒤에 동료를 두고 훈련 단계가 바뀔 때 적 진입 방향을 바꾼다",
      "objective": "합동 훈련에서 동료에게 접근하는 적을 저지한다",
      "duration": 25,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "soldier_ant"
      ],
      "props": [
        "jeju_rock",
        "barricade",
        "rescue_beacon",
        "camp_tent"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "민병규",
          "portrait": "minbyunggu",
          "text": "뒤는 제가 볼게요. 다들 방벽 안으로 들어오는 적만 막아 주세요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "trial",
          "label": "방벽 보호 훈련",
          "text": "방벽 보호 훈련",
          "target": 12
        },
        {
          "type": "defend",
          "label": "합동 대원의 방어 유지",
          "text": "합동 대원의 방어 유지",
          "duration": 25,
          "seconds": 25
        }
      ]
    },
    {
      "id": "yoonho-7",
      "hunter": "yoonho",
      "number": 7,
      "title": "제주도 레이드",
      "map": "insect_hive",
      "secondaryMap": "jeju_coast",
      "goal": "interact",
      "brief": "굴 후방 길목에서 돌격 개미를 막고 개미왕의 첫 기습 뒤 구조 신호 지점에 도달하게 한다",
      "objective": "부상자 쪽 진입로를 확보하고 구조 신호를 보낼 때까지 생존한다",
      "duration": 35,
      "target": 1,
      "boss": "ant_king",
      "bosses": [
        "ant_king"
      ],
      "enemies": [
        "soldier_ant",
        "ant_guard"
      ],
      "props": [
        "egg_cluster",
        "pillar",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": "yoonho_rescue",
      "resultStory": "yoonho_rescue",
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "후방 통로가 무너지면 부상자에게 닿을 수 없어. 구조 신호를 보낸다."
        }
      ],
      "resultDialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "구조 신호는 올라갔다. 합류할 수 있을 때까지 여기서 버틴다."
        }
      ],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "checkpoint",
          "label": "의무병 쪽 후방 진입로 확보",
          "text": "의무병 쪽 후방 진입로 확보"
        },
        {
          "type": "wave",
          "label": "후방으로 돌격하는 개미 저지",
          "text": "후방으로 돌격하는 개미 저지",
          "target": 14
        },
        {
          "type": "survive",
          "label": "개미왕 첫 기습 생존",
          "text": "개미왕 첫 기습 생존",
          "boss": "ant_king",
          "bossCategory": "bosses",
          "duration": 20,
          "seconds": 20
        },
        {
          "type": "interact",
          "label": "구조 신호기 점등",
          "text": "구조 신호기 점등",
          "target": 1
        }
      ]
    },
    {
      "id": "yoonho-8",
      "hunter": "yoonho",
      "number": 8,
      "title": "동료를 잃은 분노",
      "map": "insect_hive",
      "secondaryMap": "beast_cavern",
      "goal": "escape",
      "brief": "고치 밀집 구간을 통과한 뒤 갈래 동굴에서 잔당과 다른 적의 진입을 분리한다",
      "objective": "개미 잔당 공세를 막고 고위험 게이트를 돌파한다",
      "duration": 35,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "soldier_ant",
        "wolf"
      ],
      "props": [
        "egg_cluster",
        "pillar",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "남은 개미를 몰아내자. 다음 게이트로 가는 길에 동료 이름을 잊지 않겠다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "wave",
          "label": "동굴 출구까지의 잔당 격파",
          "text": "동굴 출구까지의 잔당 격파",
          "target": 18
        },
        {
          "type": "escape",
          "label": "고위험 게이트에서 탈출",
          "text": "고위험 게이트에서 탈출"
        }
      ]
    },
    {
      "id": "yoonho-9",
      "hunter": "yoonho",
      "number": 9,
      "title": "군주 침공",
      "map": "urban_ruins",
      "secondaryMap": "monarch_battlefield",
      "goal": "defend",
      "brief": "전장 잔해 사이에 넓은 우회로와 짧은 병목을 두고 NPC 대피 경로는 별도로 고정한다",
      "objective": "지정 헌터와 민간인을 구조 지점까지 호송한다",
      "duration": 26,
      "target": 1,
      "boss": null,
      "bosses": [],
      "enemies": [
        "high_orc",
        "ice_elf"
      ],
      "props": [
        "blue_gate",
        "barricade",
        "rescue_beacon",
        "exit_marker"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "내가 좁은 길을 막을 동안 모두 안전 지대로 가요."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "escort",
          "label": "지정 헌터와 민간인을 구조점까지 호송",
          "text": "지정 헌터와 민간인을 구조점까지 호송",
          "target": 1
        },
        {
          "type": "defend",
          "label": "구조점 사수",
          "text": "구조점 사수",
          "duration": 26,
          "seconds": 26
        }
      ]
    },
    {
      "id": "yoonho-10",
      "hunter": "yoonho",
      "number": 10,
      "title": "최후의 백호",
      "map": "monarch_battlefield",
      "secondaryMap": null,
      "goal": "wave",
      "brief": "외곽 두 통로에서 순차 돌격시키고 중앙 방어선은 야수화 중 두 접근로를 오갈 수 있게 비운다",
      "objective": "최종 방어선의 돌파를 저지한다",
      "duration": 35,
      "target": 18,
      "boss": null,
      "bosses": [],
      "enemies": [
        "knight",
        "high_orc"
      ],
      "props": [
        "war_crystal",
        "barricade",
        "chest",
        "rescue_beacon"
      ],
      "items": [
        "health_potion"
      ],
      "story": null,
      "resultStory": null,
      "dialogue": [
        {
          "speaker": "백윤호",
          "portrait": "yoonho",
          "text": "왼쪽 통로부터 온다. 야수화할 때 두 길을 한 번에 끊어낸다."
        }
      ],
      "resultDialogue": [],
      "shadows": [],
      "unlock": {
        "items": [],
        "shadows": [],
        "jobChange": false
      },
      "stages": [
        {
          "type": "defend",
          "label": "최종 방어선 유지",
          "text": "최종 방어선 유지",
          "duration": 37,
          "seconds": 37
        },
        {
          "type": "wave",
          "label": "마지막 돌파 저지",
          "text": "마지막 돌파 저지",
          "target": 18
        }
      ]
    }
  ]
};

export const FREE_GATE = {
  "id": "free-drainage",
  "hunter": null,
  "number": 0,
  "title": "역류하는 배수장",
  "map": "drainage",
  "secondaryMap": null,
  "goal": "boss",
  "brief": "펌프실의 물이 역류한다. 밸브로 통로를 열고 갑각수를 견제하라.",
  "objective": "밸브를 열어 배수로를 개방하고 갑각수를 처치한다.",
  "duration": 45,
  "target": 1,
  "boss": "pump_crab",
  "bosses": [
    "pump_crab"
  ],
  "enemies": [
    "pump_crab"
  ],
  "props": [
    "pump",
    "valve",
    "pillar",
    "exit_marker"
  ],
  "items": [
    "health_potion",
    "mana_potion"
  ],
  "story": null,
  "resultStory": null,
  "dialogue": [
    {
      "speaker": "고건희",
      "portrait": "gunhee",
      "text": "배수장에 남은 인원이 없는지 확인했습니다. 준비되면 출격하십시오."
    }
  ],
  "resultDialogue": [],
  "shadows": [],
  "unlock": {
    "items": [],
    "shadows": [],
    "jobChange": false
  },
  "stages": [
    {
      "type": "interact",
      "label": "밸브를 열어 진입 경로 변경",
      "text": "밸브를 열어 진입 경로 변경",
      "target": 1
    },
    {
      "type": "boss",
      "label": "배수장 갑각수 처치",
      "text": "배수장 갑각수 처치",
      "boss": "pump_crab",
      "bossCategory": "enemies"
    }
  ]
};

export const ART = [
  {
    "category": "bosses",
    "id": "ant_king",
    "label": "개미왕",
    "src": "art/bosses/ant_king.webp"
  },
  {
    "category": "bosses",
    "id": "ant_queen",
    "label": "개미 여왕",
    "src": "art/bosses/ant_queen.webp"
  },
  {
    "category": "bosses",
    "id": "antares",
    "label": "안타레스",
    "src": "art/bosses/antares.webp"
  },
  {
    "category": "bosses",
    "id": "architect",
    "label": "설계자",
    "src": "art/bosses/architect.webp"
  },
  {
    "category": "bosses",
    "id": "baran",
    "label": "바란",
    "src": "art/bosses/baran.webp"
  },
  {
    "category": "bosses",
    "id": "baruka",
    "label": "바루카",
    "src": "art/bosses/baruka.webp"
  },
  {
    "category": "bosses",
    "id": "beast_monarch",
    "label": "야수의 군주",
    "src": "art/bosses/beast_monarch.webp"
  },
  {
    "category": "bosses",
    "id": "cerberus",
    "label": "켈베로스",
    "src": "art/bosses/cerberus.webp"
  },
  {
    "category": "bosses",
    "id": "frost_monarch",
    "label": "혹한의 군주",
    "src": "art/bosses/frost_monarch.webp"
  },
  {
    "category": "bosses",
    "id": "giant",
    "label": "거인",
    "src": "art/bosses/giant.webp"
  },
  {
    "category": "bosses",
    "id": "hwang_dongsuk",
    "label": "황동석",
    "src": "art/bosses/hwang_dongsuk.webp"
  },
  {
    "category": "bosses",
    "id": "igris_crimson",
    "label": "핏빛 이그리트",
    "src": "art/bosses/igris_crimson.webp"
  },
  {
    "category": "bosses",
    "id": "kargalgan",
    "label": "카르갈간",
    "src": "art/bosses/kargalgan.webp"
  },
  {
    "category": "bosses",
    "id": "kasaka",
    "label": "카사카",
    "src": "art/bosses/kasaka.webp"
  },
  {
    "category": "bosses",
    "id": "metus",
    "label": "메투스",
    "src": "art/bosses/metus.webp"
  },
  {
    "category": "bosses",
    "id": "plague_monarch",
    "label": "역병의 군주",
    "src": "art/bosses/plague_monarch.webp"
  },
  {
    "category": "bosses",
    "id": "stone_idol",
    "label": "거대 석상",
    "src": "art/bosses/stone_idol.webp"
  },
  {
    "category": "bosses",
    "id": "vulcan",
    "label": "볼칸",
    "src": "art/bosses/vulcan.webp"
  },
  {
    "category": "enemies",
    "id": "ant_guard",
    "label": "경비 개미",
    "src": "art/enemies/ant_guard.webp"
  },
  {
    "category": "enemies",
    "id": "demon_sentry",
    "label": "악마 파수병",
    "src": "art/enemies/demon_sentry.webp"
  },
  {
    "category": "enemies",
    "id": "goblin",
    "label": "고블린",
    "src": "art/enemies/goblin.webp"
  },
  {
    "category": "enemies",
    "id": "high_orc",
    "label": "하이 오크",
    "src": "art/enemies/high_orc.webp"
  },
  {
    "category": "enemies",
    "id": "ice_bear",
    "label": "얼음곰",
    "src": "art/enemies/ice_bear.webp"
  },
  {
    "category": "enemies",
    "id": "ice_elf",
    "label": "아이스 엘프",
    "src": "art/enemies/ice_elf.webp"
  },
  {
    "category": "enemies",
    "id": "knight",
    "label": "갑주 기사",
    "src": "art/enemies/knight.webp"
  },
  {
    "category": "enemies",
    "id": "orc_axeman",
    "label": "오크 도끼병",
    "src": "art/enemies/orc_axeman.webp"
  },
  {
    "category": "enemies",
    "id": "pump_crab",
    "label": "배수장 갑각수",
    "src": "art/enemies/pump_crab.webp"
  },
  {
    "category": "enemies",
    "id": "raider_blade",
    "label": "공격대 검사",
    "src": "art/enemies/raider_blade.webp"
  },
  {
    "category": "enemies",
    "id": "soldier_ant",
    "label": "병정개미",
    "src": "art/enemies/soldier_ant.webp"
  },
  {
    "category": "enemies",
    "id": "stone_guard",
    "label": "석상 수호병",
    "src": "art/enemies/stone_guard.webp"
  },
  {
    "category": "enemies",
    "id": "subway_spider",
    "label": "지하 거미",
    "src": "art/enemies/subway_spider.webp"
  },
  {
    "category": "enemies",
    "id": "wolf",
    "label": "늑대",
    "src": "art/enemies/wolf.webp"
  },
  {
    "category": "hunters",
    "id": "beast_back_idle",
    "label": "야수화 백윤호 · 후면 대기",
    "src": "art/hunters/beast_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "beast_back_walk_a",
    "label": "야수화 백윤호 · 후면 이동 A",
    "src": "art/hunters/beast_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "beast_back_walk_b",
    "label": "야수화 백윤호 · 후면 이동 B",
    "src": "art/hunters/beast_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "beast_evade",
    "label": "야수화 백윤호 · 회피",
    "src": "art/hunters/beast_evade.webp"
  },
  {
    "category": "hunters",
    "id": "beast_hit",
    "label": "야수화 백윤호 · 공격",
    "src": "art/hunters/beast_hit.webp"
  },
  {
    "category": "hunters",
    "id": "beast_idle",
    "label": "야수화 백윤호 · 대기",
    "src": "art/hunters/beast_idle.webp"
  },
  {
    "category": "hunters",
    "id": "beast_walk_a",
    "label": "야수화 백윤호 · 이동 A",
    "src": "art/hunters/beast_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "beast_walk_b",
    "label": "야수화 백윤호 · 이동 B",
    "src": "art/hunters/beast_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "beast_windup",
    "label": "야수화 백윤호 · 공격 준비",
    "src": "art/hunters/beast_windup.webp"
  },
  {
    "category": "hunters",
    "id": "haein_attack_hit",
    "label": "차해인 · 공격",
    "src": "art/hunters/haein_attack_hit.webp"
  },
  {
    "category": "hunters",
    "id": "haein_attack_windup",
    "label": "차해인 · 공격 준비",
    "src": "art/hunters/haein_attack_windup.webp"
  },
  {
    "category": "hunters",
    "id": "haein_back_idle",
    "label": "차해인 · 후면 대기",
    "src": "art/hunters/haein_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "haein_back_walk_a",
    "label": "차해인 · 후면 이동 A",
    "src": "art/hunters/haein_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "haein_back_walk_b",
    "label": "차해인 · 후면 이동 B",
    "src": "art/hunters/haein_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "haein_evade",
    "label": "차해인 · 회피",
    "src": "art/hunters/haein_evade.webp"
  },
  {
    "category": "hunters",
    "id": "haein_idle",
    "label": "차해인 · 대기",
    "src": "art/hunters/haein_idle.webp"
  },
  {
    "category": "hunters",
    "id": "haein_walk_a",
    "label": "차해인 · 이동 A",
    "src": "art/hunters/haein_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "haein_walk_b",
    "label": "차해인 · 이동 B",
    "src": "art/hunters/haein_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_attack_hit",
    "label": "성진우 · 공격",
    "src": "art/hunters/jinwoo_attack_hit.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_attack_windup",
    "label": "성진우 · 공격 준비",
    "src": "art/hunters/jinwoo_attack_windup.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_back_idle",
    "label": "성진우 · 후면 대기",
    "src": "art/hunters/jinwoo_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_back_walk_a",
    "label": "성진우 · 후면 이동 A",
    "src": "art/hunters/jinwoo_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_back_walk_b",
    "label": "성진우 · 후면 이동 B",
    "src": "art/hunters/jinwoo_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_attack_hit",
    "label": "각성 전 성진우 · 공격",
    "src": "art/hunters/jinwoo_early_attack_hit.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_attack_windup",
    "label": "각성 전 성진우 · 공격 준비",
    "src": "art/hunters/jinwoo_early_attack_windup.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_back_idle",
    "label": "각성 전 성진우 · 후면 대기",
    "src": "art/hunters/jinwoo_early_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_back_walk_a",
    "label": "각성 전 성진우 · 후면 이동 A",
    "src": "art/hunters/jinwoo_early_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_back_walk_b",
    "label": "각성 전 성진우 · 후면 이동 B",
    "src": "art/hunters/jinwoo_early_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_evade",
    "label": "각성 전 성진우 · 회피",
    "src": "art/hunters/jinwoo_early_evade.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_idle",
    "label": "각성 전 성진우 · 대기",
    "src": "art/hunters/jinwoo_early_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_walk_a",
    "label": "각성 전 성진우 · 이동 A",
    "src": "art/hunters/jinwoo_early_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_early_walk_b",
    "label": "각성 전 성진우 · 이동 B",
    "src": "art/hunters/jinwoo_early_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_evade",
    "label": "성진우 · 회피",
    "src": "art/hunters/jinwoo_evade.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_idle",
    "label": "성진우 · 대기",
    "src": "art/hunters/jinwoo_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_walk_a",
    "label": "성진우 · 이동 A",
    "src": "art/hunters/jinwoo_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jinwoo_walk_b",
    "label": "성진우 · 이동 B",
    "src": "art/hunters/jinwoo_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_attack_hit",
    "label": "최종인 · 공격",
    "src": "art/hunters/jongin_attack_hit.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_attack_windup",
    "label": "최종인 · 공격 준비",
    "src": "art/hunters/jongin_attack_windup.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_back_idle",
    "label": "최종인 · 후면 대기",
    "src": "art/hunters/jongin_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_back_walk_a",
    "label": "최종인 · 후면 이동 A",
    "src": "art/hunters/jongin_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_back_walk_b",
    "label": "최종인 · 후면 이동 B",
    "src": "art/hunters/jongin_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_evade",
    "label": "최종인 · 회피",
    "src": "art/hunters/jongin_evade.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_idle",
    "label": "최종인 · 대기",
    "src": "art/hunters/jongin_idle.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_walk_a",
    "label": "최종인 · 이동 A",
    "src": "art/hunters/jongin_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "jongin_walk_b",
    "label": "최종인 · 이동 B",
    "src": "art/hunters/jongin_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_attack_hit",
    "label": "백윤호 · 공격",
    "src": "art/hunters/yoonho_attack_hit.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_attack_windup",
    "label": "백윤호 · 공격 준비",
    "src": "art/hunters/yoonho_attack_windup.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_back_idle",
    "label": "백윤호 · 후면 대기",
    "src": "art/hunters/yoonho_back_idle.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_back_walk_a",
    "label": "백윤호 · 후면 이동 A",
    "src": "art/hunters/yoonho_back_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_back_walk_b",
    "label": "백윤호 · 후면 이동 B",
    "src": "art/hunters/yoonho_back_walk_b.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_evade",
    "label": "백윤호 · 회피",
    "src": "art/hunters/yoonho_evade.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_idle",
    "label": "백윤호 · 대기",
    "src": "art/hunters/yoonho_idle.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_walk_a",
    "label": "백윤호 · 이동 A",
    "src": "art/hunters/yoonho_walk_a.webp"
  },
  {
    "category": "hunters",
    "id": "yoonho_walk_b",
    "label": "백윤호 · 이동 B",
    "src": "art/hunters/yoonho_walk_b.webp"
  },
  {
    "category": "icons",
    "id": "burn",
    "label": "화상",
    "src": "art/icons/burn.webp"
  },
  {
    "category": "icons",
    "id": "combo",
    "label": "연속 공격",
    "src": "art/icons/combo.webp"
  },
  {
    "category": "icons",
    "id": "command",
    "label": "지휘",
    "src": "art/icons/command.webp"
  },
  {
    "category": "icons",
    "id": "dagger",
    "label": "단검",
    "src": "art/icons/dagger.webp"
  },
  {
    "category": "icons",
    "id": "dodge",
    "label": "회피",
    "src": "art/icons/dodge.webp"
  },
  {
    "category": "icons",
    "id": "extract",
    "label": "추출",
    "src": "art/icons/extract.webp"
  },
  {
    "category": "icons",
    "id": "hp",
    "label": "체력",
    "src": "art/icons/hp.webp"
  },
  {
    "category": "icons",
    "id": "interact",
    "label": "상호작용",
    "src": "art/icons/interact.webp"
  },
  {
    "category": "icons",
    "id": "mana",
    "label": "마력",
    "src": "art/icons/mana.webp"
  },
  {
    "category": "icons",
    "id": "rage",
    "label": "분노",
    "src": "art/icons/rage.webp"
  },
  {
    "category": "icons",
    "id": "reward",
    "label": "보상",
    "src": "art/icons/reward.webp"
  },
  {
    "category": "icons",
    "id": "xp",
    "label": "경험치",
    "src": "art/icons/xp.webp"
  },
  {
    "category": "items",
    "id": "elixir",
    "label": "생명의 신수",
    "src": "art/items/elixir.webp"
  },
  {
    "category": "items",
    "id": "greed_orb",
    "label": "탐욕의 구슬",
    "src": "art/items/greed_orb.webp"
  },
  {
    "category": "items",
    "id": "health_potion",
    "label": "회복 물약",
    "src": "art/items/health_potion.webp"
  },
  {
    "category": "items",
    "id": "ice_dagger",
    "label": "빙결 단검",
    "src": "art/items/ice_dagger.webp"
  },
  {
    "category": "items",
    "id": "kasaka_fang",
    "label": "카사카의 독니",
    "src": "art/items/kasaka_fang.webp"
  },
  {
    "category": "items",
    "id": "mana_potion",
    "label": "마력 물약",
    "src": "art/items/mana_potion.webp"
  },
  {
    "category": "items",
    "id": "shadow_rune",
    "label": "그림자 룬",
    "src": "art/items/shadow_rune.webp"
  },
  {
    "category": "items",
    "id": "system_key",
    "label": "시스템 열쇠",
    "src": "art/items/system_key.webp"
  },
  {
    "category": "maps",
    "id": "beast_cavern",
    "label": "야수 동굴",
    "src": "art/maps/beast_cavern.webp"
  },
  {
    "category": "maps",
    "id": "demon_castle",
    "label": "악마성 뜰",
    "src": "art/maps/demon_castle.webp"
  },
  {
    "category": "maps",
    "id": "demon_summit",
    "label": "악마성 최상층",
    "src": "art/maps/demon_summit.webp"
  },
  {
    "category": "maps",
    "id": "double_dungeon",
    "label": "이중 던전",
    "src": "art/maps/double_dungeon.webp"
  },
  {
    "category": "maps",
    "id": "drainage",
    "label": "배수장",
    "src": "art/maps/drainage.webp"
  },
  {
    "category": "maps",
    "id": "guild_training",
    "label": "길드 훈련장",
    "src": "art/maps/guild_training.webp"
  },
  {
    "category": "maps",
    "id": "insect_hive",
    "label": "제주 개미굴",
    "src": "art/maps/insect_hive.webp"
  },
  {
    "category": "maps",
    "id": "japan_gate",
    "label": "일본 게이트",
    "src": "art/maps/japan_gate.webp"
  },
  {
    "category": "maps",
    "id": "jeju_coast",
    "label": "제주 해안",
    "src": "art/maps/jeju_coast.webp"
  },
  {
    "category": "maps",
    "id": "mine",
    "label": "마정석 광산",
    "src": "art/maps/mine.webp"
  },
  {
    "category": "maps",
    "id": "monarch_battlefield",
    "label": "군주 전장",
    "src": "art/maps/monarch_battlefield.webp"
  },
  {
    "category": "maps",
    "id": "orc_sanctum",
    "label": "하이 오크 제단",
    "src": "art/maps/orc_sanctum.webp"
  },
  {
    "category": "maps",
    "id": "red_gate",
    "label": "레드 게이트 설원",
    "src": "art/maps/red_gate.webp"
  },
  {
    "category": "maps",
    "id": "subway",
    "label": "침수 지하철",
    "src": "art/maps/subway.webp"
  },
  {
    "category": "maps",
    "id": "throne_room",
    "label": "전직 왕좌실",
    "src": "art/maps/throne_room.webp"
  },
  {
    "category": "maps",
    "id": "urban_ruins",
    "label": "도심 폐허",
    "src": "art/maps/urban_ruins.webp"
  },
  {
    "category": "portraits",
    "id": "gunhee",
    "label": "고건희",
    "src": "art/portraits/gunhee.webp"
  },
  {
    "category": "portraits",
    "id": "haein",
    "label": "차해인",
    "src": "art/portraits/haein.webp"
  },
  {
    "category": "portraits",
    "id": "jinho",
    "label": "유진호",
    "src": "art/portraits/jinho.webp"
  },
  {
    "category": "portraits",
    "id": "jinwoo",
    "label": "성진우",
    "src": "art/portraits/jinwoo.webp"
  },
  {
    "category": "portraits",
    "id": "jongin",
    "label": "최종인",
    "src": "art/portraits/jongin.webp"
  },
  {
    "category": "portraits",
    "id": "juhee",
    "label": "이주희",
    "src": "art/portraits/juhee.webp"
  },
  {
    "category": "portraits",
    "id": "minbyunggu",
    "label": "민병규",
    "src": "art/portraits/minbyunggu.webp"
  },
  {
    "category": "portraits",
    "id": "yoonho",
    "label": "백윤호",
    "src": "art/portraits/yoonho.webp"
  },
  {
    "category": "props",
    "id": "altar",
    "label": "제단",
    "src": "art/props/altar.webp"
  },
  {
    "category": "props",
    "id": "barricade",
    "label": "방벽",
    "src": "art/props/barricade.webp"
  },
  {
    "category": "props",
    "id": "blue_gate",
    "label": "푸른 게이트",
    "src": "art/props/blue_gate.webp"
  },
  {
    "category": "props",
    "id": "camp_tent",
    "label": "야영 천막",
    "src": "art/props/camp_tent.webp"
  },
  {
    "category": "props",
    "id": "chest",
    "label": "보물 상자",
    "src": "art/props/chest.webp"
  },
  {
    "category": "props",
    "id": "demon_brazier",
    "label": "악마 화로",
    "src": "art/props/demon_brazier.webp"
  },
  {
    "category": "props",
    "id": "egg_cluster",
    "label": "알 무더기",
    "src": "art/props/egg_cluster.webp"
  },
  {
    "category": "props",
    "id": "exit_marker",
    "label": "출구 표지",
    "src": "art/props/exit_marker.webp"
  },
  {
    "category": "props",
    "id": "guild_dummy",
    "label": "훈련 표적",
    "src": "art/props/guild_dummy.webp"
  },
  {
    "category": "props",
    "id": "ice_wall",
    "label": "얼음벽",
    "src": "art/props/ice_wall.webp"
  },
  {
    "category": "props",
    "id": "jeju_rock",
    "label": "제주 현무암",
    "src": "art/props/jeju_rock.webp"
  },
  {
    "category": "props",
    "id": "ore_cart",
    "label": "광차",
    "src": "art/props/ore_cart.webp"
  },
  {
    "category": "props",
    "id": "pillar",
    "label": "기둥",
    "src": "art/props/pillar.webp"
  },
  {
    "category": "props",
    "id": "pump",
    "label": "배수 펌프",
    "src": "art/props/pump.webp"
  },
  {
    "category": "props",
    "id": "red_gate",
    "label": "레드 게이트",
    "src": "art/props/red_gate.webp"
  },
  {
    "category": "props",
    "id": "rescue_beacon",
    "label": "구조 신호기",
    "src": "art/props/rescue_beacon.webp"
  },
  {
    "category": "props",
    "id": "shrine_statue",
    "label": "신전 석상",
    "src": "art/props/shrine_statue.webp"
  },
  {
    "category": "props",
    "id": "subway_crate",
    "label": "지하철 상자",
    "src": "art/props/subway_crate.webp"
  },
  {
    "category": "props",
    "id": "valve",
    "label": "밸브",
    "src": "art/props/valve.webp"
  },
  {
    "category": "props",
    "id": "war_crystal",
    "label": "전장 결정",
    "src": "art/props/war_crystal.webp"
  },
  {
    "category": "shadows",
    "id": "bellion",
    "label": "벨리온",
    "src": "art/shadows/bellion.webp"
  },
  {
    "category": "shadows",
    "id": "beru",
    "label": "베르",
    "src": "art/shadows/beru.webp"
  },
  {
    "category": "shadows",
    "id": "greed",
    "label": "그리드",
    "src": "art/shadows/greed.webp"
  },
  {
    "category": "shadows",
    "id": "igris",
    "label": "이그리트",
    "src": "art/shadows/igris.webp"
  },
  {
    "category": "shadows",
    "id": "iron",
    "label": "아이언",
    "src": "art/shadows/iron.webp"
  },
  {
    "category": "shadows",
    "id": "jima",
    "label": "지마",
    "src": "art/shadows/jima.webp"
  },
  {
    "category": "shadows",
    "id": "kaisel",
    "label": "카이셀",
    "src": "art/shadows/kaisel.webp"
  },
  {
    "category": "shadows",
    "id": "shadow_infantry",
    "label": "그림자 보병",
    "src": "art/shadows/shadow_infantry.webp"
  },
  {
    "category": "shadows",
    "id": "shadow_knight",
    "label": "그림자 기사",
    "src": "art/shadows/shadow_knight.webp"
  },
  {
    "category": "shadows",
    "id": "shadow_mage",
    "label": "그림자 마법병",
    "src": "art/shadows/shadow_mage.webp"
  },
  {
    "category": "shadows",
    "id": "tank",
    "label": "탱크",
    "src": "art/shadows/tank.webp"
  },
  {
    "category": "shadows",
    "id": "tusk",
    "label": "어금니",
    "src": "art/shadows/tusk.webp"
  },
  {
    "category": "story",
    "id": "arise_igris",
    "label": "일어나라, 이그리트",
    "src": "art/story/arise_igris.webp"
  },
  {
    "category": "story",
    "id": "beru_joins",
    "label": "베르의 합류",
    "src": "art/story/beru_joins.webp"
  },
  {
    "category": "story",
    "id": "double_dungeon_vow",
    "label": "이중 던전의 맹세",
    "src": "art/story/double_dungeon_vow.webp"
  },
  {
    "category": "story",
    "id": "haein_challenge",
    "label": "차해인의 검술 도전",
    "src": "art/story/haein_challenge.webp"
  },
  {
    "category": "story",
    "id": "jeju_raid",
    "label": "제주도 레이드",
    "src": "art/story/jeju_raid.webp"
  },
  {
    "category": "story",
    "id": "job_change",
    "label": "전직 시험",
    "src": "art/story/job_change.webp"
  },
  {
    "category": "story",
    "id": "jongin_fireline",
    "label": "최종인의 화염 방어선",
    "src": "art/story/jongin_fireline.webp"
  },
  {
    "category": "story",
    "id": "kaisel_flight",
    "label": "카이셀의 비행",
    "src": "art/story/kaisel_flight.webp"
  },
  {
    "category": "story",
    "id": "monarch_finale",
    "label": "군주의 최종 전쟁",
    "src": "art/story/monarch_finale.webp"
  },
  {
    "category": "story",
    "id": "red_gate_party",
    "label": "레드 게이트의 공격대",
    "src": "art/story/red_gate_party.webp"
  },
  {
    "category": "story",
    "id": "tusk_awakens",
    "label": "어금니의 각성",
    "src": "art/story/tusk_awakens.webp"
  },
  {
    "category": "story",
    "id": "yoonho_rescue",
    "label": "백윤호의 구조 작전",
    "src": "art/story/yoonho_rescue.webp"
  },
  {
    "category": "ui",
    "id": "health_frame",
    "label": "체력 프레임",
    "src": "art/ui/health_frame.webp"
  },
  {
    "category": "ui",
    "id": "hunter_card",
    "label": "헌터 카드",
    "src": "art/ui/hunter_card.webp"
  },
  {
    "category": "ui",
    "id": "loot_panel",
    "label": "보상 패널",
    "src": "art/ui/loot_panel.webp"
  },
  {
    "category": "ui",
    "id": "mana_frame",
    "label": "마력 프레임",
    "src": "art/ui/mana_frame.webp"
  },
  {
    "category": "ui",
    "id": "quest_panel",
    "label": "임무 패널",
    "src": "art/ui/quest_panel.webp"
  },
  {
    "category": "ui",
    "id": "skill_slot",
    "label": "스킬 슬롯",
    "src": "art/ui/skill_slot.webp"
  },
  {
    "category": "vfx",
    "id": "frost_fade",
    "label": "빙결 · 소멸",
    "src": "art/vfx/frost_fade.webp"
  },
  {
    "category": "vfx",
    "id": "frost_peak",
    "label": "빙결 · 발동",
    "src": "art/vfx/frost_peak.webp"
  },
  {
    "category": "vfx",
    "id": "frost_start",
    "label": "빙결 · 시작",
    "src": "art/vfx/frost_start.webp"
  },
  {
    "category": "vfx",
    "id": "haein_a_fade",
    "label": "차해인 · A 소멸",
    "src": "art/vfx/haein_a_fade.webp"
  },
  {
    "category": "vfx",
    "id": "haein_a_peak",
    "label": "차해인 · A 발동",
    "src": "art/vfx/haein_a_peak.webp"
  },
  {
    "category": "vfx",
    "id": "haein_a_start",
    "label": "차해인 · A 시작",
    "src": "art/vfx/haein_a_start.webp"
  },
  {
    "category": "vfx",
    "id": "haein_b_fade",
    "label": "차해인 · B 소멸",
    "src": "art/vfx/haein_b_fade.webp"
  },
  {
    "category": "vfx",
    "id": "haein_b_peak",
    "label": "차해인 · B 발동",
    "src": "art/vfx/haein_b_peak.webp"
  },
  {
    "category": "vfx",
    "id": "haein_b_start",
    "label": "차해인 · B 시작",
    "src": "art/vfx/haein_b_start.webp"
  },
  {
    "category": "vfx",
    "id": "hit_circle",
    "label": "원형 타격",
    "src": "art/vfx/hit_circle.webp"
  },
  {
    "category": "vfx",
    "id": "hit_cone",
    "label": "부채꼴 타격",
    "src": "art/vfx/hit_cone.webp"
  },
  {
    "category": "vfx",
    "id": "hit_strip",
    "label": "직선 타격",
    "src": "art/vfx/hit_strip.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_a_fade",
    "label": "성진우 · A 소멸",
    "src": "art/vfx/jinwoo_a_fade.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_a_peak",
    "label": "성진우 · A 발동",
    "src": "art/vfx/jinwoo_a_peak.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_a_start",
    "label": "성진우 · A 시작",
    "src": "art/vfx/jinwoo_a_start.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_b_fade",
    "label": "성진우 · B 소멸",
    "src": "art/vfx/jinwoo_b_fade.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_b_peak",
    "label": "성진우 · B 발동",
    "src": "art/vfx/jinwoo_b_peak.webp"
  },
  {
    "category": "vfx",
    "id": "jinwoo_b_start",
    "label": "성진우 · B 시작",
    "src": "art/vfx/jinwoo_b_start.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_a_fade",
    "label": "최종인 · A 소멸",
    "src": "art/vfx/jongin_a_fade.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_a_peak",
    "label": "최종인 · A 발동",
    "src": "art/vfx/jongin_a_peak.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_a_start",
    "label": "최종인 · A 시작",
    "src": "art/vfx/jongin_a_start.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_b_fade",
    "label": "최종인 · B 소멸",
    "src": "art/vfx/jongin_b_fade.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_b_peak",
    "label": "최종인 · B 발동",
    "src": "art/vfx/jongin_b_peak.webp"
  },
  {
    "category": "vfx",
    "id": "jongin_b_start",
    "label": "최종인 · B 시작",
    "src": "art/vfx/jongin_b_start.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_a_fade",
    "label": "그림자 · A 소멸",
    "src": "art/vfx/shadow_a_fade.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_a_peak",
    "label": "그림자 · A 발동",
    "src": "art/vfx/shadow_a_peak.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_a_start",
    "label": "그림자 · A 시작",
    "src": "art/vfx/shadow_a_start.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_b_fade",
    "label": "그림자 · B 소멸",
    "src": "art/vfx/shadow_b_fade.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_b_peak",
    "label": "그림자 · B 발동",
    "src": "art/vfx/shadow_b_peak.webp"
  },
  {
    "category": "vfx",
    "id": "shadow_b_start",
    "label": "그림자 · B 시작",
    "src": "art/vfx/shadow_b_start.webp"
  },
  {
    "category": "vfx",
    "id": "stone_fade",
    "label": "석상 · 소멸",
    "src": "art/vfx/stone_fade.webp"
  },
  {
    "category": "vfx",
    "id": "stone_peak",
    "label": "석상 · 발동",
    "src": "art/vfx/stone_peak.webp"
  },
  {
    "category": "vfx",
    "id": "stone_start",
    "label": "석상 · 시작",
    "src": "art/vfx/stone_start.webp"
  },
  {
    "category": "vfx",
    "id": "warn_circle",
    "label": "원형 위험 예고",
    "src": "art/vfx/warn_circle.webp"
  },
  {
    "category": "vfx",
    "id": "warn_cone",
    "label": "부채꼴 위험 예고",
    "src": "art/vfx/warn_cone.webp"
  },
  {
    "category": "vfx",
    "id": "warn_strip",
    "label": "직선 위험 예고",
    "src": "art/vfx/warn_strip.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_a_fade",
    "label": "백윤호 · A 소멸",
    "src": "art/vfx/yoonho_a_fade.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_a_peak",
    "label": "백윤호 · A 발동",
    "src": "art/vfx/yoonho_a_peak.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_a_start",
    "label": "백윤호 · A 시작",
    "src": "art/vfx/yoonho_a_start.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_b_fade",
    "label": "백윤호 · B 소멸",
    "src": "art/vfx/yoonho_b_fade.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_b_peak",
    "label": "백윤호 · B 발동",
    "src": "art/vfx/yoonho_b_peak.webp"
  },
  {
    "category": "vfx",
    "id": "yoonho_b_start",
    "label": "백윤호 · B 시작",
    "src": "art/vfx/yoonho_b_start.webp"
  }
];

export const GAME_ART = {
  "bosses": {
    "ant_king": "art/bosses/ant_king.webp",
    "ant_queen": "art/bosses/ant_queen.webp",
    "antares": "art/bosses/antares.webp",
    "architect": "art/bosses/architect.webp",
    "baran": "art/bosses/baran.webp",
    "baruka": "art/bosses/baruka.webp",
    "beast_monarch": "art/bosses/beast_monarch.webp",
    "cerberus": "art/bosses/cerberus.webp",
    "frost_monarch": "art/bosses/frost_monarch.webp",
    "giant": "art/bosses/giant.webp",
    "hwang_dongsuk": "art/bosses/hwang_dongsuk.webp",
    "igris_crimson": "art/bosses/igris_crimson.webp",
    "kargalgan": "art/bosses/kargalgan.webp",
    "kasaka": "art/bosses/kasaka.webp",
    "metus": "art/bosses/metus.webp",
    "plague_monarch": "art/bosses/plague_monarch.webp",
    "stone_idol": "art/bosses/stone_idol.webp",
    "vulcan": "art/bosses/vulcan.webp"
  },
  "enemies": {
    "ant_guard": "art/enemies/ant_guard.webp",
    "demon_sentry": "art/enemies/demon_sentry.webp",
    "goblin": "art/enemies/goblin.webp",
    "high_orc": "art/enemies/high_orc.webp",
    "ice_bear": "art/enemies/ice_bear.webp",
    "ice_elf": "art/enemies/ice_elf.webp",
    "knight": "art/enemies/knight.webp",
    "orc_axeman": "art/enemies/orc_axeman.webp",
    "pump_crab": "art/enemies/pump_crab.webp",
    "raider_blade": "art/enemies/raider_blade.webp",
    "soldier_ant": "art/enemies/soldier_ant.webp",
    "stone_guard": "art/enemies/stone_guard.webp",
    "subway_spider": "art/enemies/subway_spider.webp",
    "wolf": "art/enemies/wolf.webp"
  },
  "hunters": {
    "beast_back_idle": "art/hunters/beast_back_idle.webp",
    "beast_back_walk_a": "art/hunters/beast_back_walk_a.webp",
    "beast_back_walk_b": "art/hunters/beast_back_walk_b.webp",
    "beast_evade": "art/hunters/beast_evade.webp",
    "beast_hit": "art/hunters/beast_hit.webp",
    "beast_idle": "art/hunters/beast_idle.webp",
    "beast_walk_a": "art/hunters/beast_walk_a.webp",
    "beast_walk_b": "art/hunters/beast_walk_b.webp",
    "beast_windup": "art/hunters/beast_windup.webp",
    "haein_attack_hit": "art/hunters/haein_attack_hit.webp",
    "haein_attack_windup": "art/hunters/haein_attack_windup.webp",
    "haein_back_idle": "art/hunters/haein_back_idle.webp",
    "haein_back_walk_a": "art/hunters/haein_back_walk_a.webp",
    "haein_back_walk_b": "art/hunters/haein_back_walk_b.webp",
    "haein_evade": "art/hunters/haein_evade.webp",
    "haein_idle": "art/hunters/haein_idle.webp",
    "haein_walk_a": "art/hunters/haein_walk_a.webp",
    "haein_walk_b": "art/hunters/haein_walk_b.webp",
    "jinwoo_attack_hit": "art/hunters/jinwoo_attack_hit.webp",
    "jinwoo_attack_windup": "art/hunters/jinwoo_attack_windup.webp",
    "jinwoo_back_idle": "art/hunters/jinwoo_back_idle.webp",
    "jinwoo_back_walk_a": "art/hunters/jinwoo_back_walk_a.webp",
    "jinwoo_back_walk_b": "art/hunters/jinwoo_back_walk_b.webp",
    "jinwoo_early_attack_hit": "art/hunters/jinwoo_early_attack_hit.webp",
    "jinwoo_early_attack_windup": "art/hunters/jinwoo_early_attack_windup.webp",
    "jinwoo_early_back_idle": "art/hunters/jinwoo_early_back_idle.webp",
    "jinwoo_early_back_walk_a": "art/hunters/jinwoo_early_back_walk_a.webp",
    "jinwoo_early_back_walk_b": "art/hunters/jinwoo_early_back_walk_b.webp",
    "jinwoo_early_evade": "art/hunters/jinwoo_early_evade.webp",
    "jinwoo_early_idle": "art/hunters/jinwoo_early_idle.webp",
    "jinwoo_early_walk_a": "art/hunters/jinwoo_early_walk_a.webp",
    "jinwoo_early_walk_b": "art/hunters/jinwoo_early_walk_b.webp",
    "jinwoo_evade": "art/hunters/jinwoo_evade.webp",
    "jinwoo_idle": "art/hunters/jinwoo_idle.webp",
    "jinwoo_walk_a": "art/hunters/jinwoo_walk_a.webp",
    "jinwoo_walk_b": "art/hunters/jinwoo_walk_b.webp",
    "jongin_attack_hit": "art/hunters/jongin_attack_hit.webp",
    "jongin_attack_windup": "art/hunters/jongin_attack_windup.webp",
    "jongin_back_idle": "art/hunters/jongin_back_idle.webp",
    "jongin_back_walk_a": "art/hunters/jongin_back_walk_a.webp",
    "jongin_back_walk_b": "art/hunters/jongin_back_walk_b.webp",
    "jongin_evade": "art/hunters/jongin_evade.webp",
    "jongin_idle": "art/hunters/jongin_idle.webp",
    "jongin_walk_a": "art/hunters/jongin_walk_a.webp",
    "jongin_walk_b": "art/hunters/jongin_walk_b.webp",
    "yoonho_attack_hit": "art/hunters/yoonho_attack_hit.webp",
    "yoonho_attack_windup": "art/hunters/yoonho_attack_windup.webp",
    "yoonho_back_idle": "art/hunters/yoonho_back_idle.webp",
    "yoonho_back_walk_a": "art/hunters/yoonho_back_walk_a.webp",
    "yoonho_back_walk_b": "art/hunters/yoonho_back_walk_b.webp",
    "yoonho_evade": "art/hunters/yoonho_evade.webp",
    "yoonho_idle": "art/hunters/yoonho_idle.webp",
    "yoonho_walk_a": "art/hunters/yoonho_walk_a.webp",
    "yoonho_walk_b": "art/hunters/yoonho_walk_b.webp"
  },
  "icons": {
    "burn": "art/icons/burn.webp",
    "combo": "art/icons/combo.webp",
    "command": "art/icons/command.webp",
    "dagger": "art/icons/dagger.webp",
    "dodge": "art/icons/dodge.webp",
    "extract": "art/icons/extract.webp",
    "hp": "art/icons/hp.webp",
    "interact": "art/icons/interact.webp",
    "mana": "art/icons/mana.webp",
    "rage": "art/icons/rage.webp",
    "reward": "art/icons/reward.webp",
    "xp": "art/icons/xp.webp"
  },
  "items": {
    "elixir": "art/items/elixir.webp",
    "greed_orb": "art/items/greed_orb.webp",
    "health_potion": "art/items/health_potion.webp",
    "ice_dagger": "art/items/ice_dagger.webp",
    "kasaka_fang": "art/items/kasaka_fang.webp",
    "mana_potion": "art/items/mana_potion.webp",
    "shadow_rune": "art/items/shadow_rune.webp",
    "system_key": "art/items/system_key.webp"
  },
  "maps": {
    "beast_cavern": "art/maps/beast_cavern.webp",
    "demon_castle": "art/maps/demon_castle.webp",
    "demon_summit": "art/maps/demon_summit.webp",
    "double_dungeon": "art/maps/double_dungeon.webp",
    "drainage": "art/maps/drainage.webp",
    "guild_training": "art/maps/guild_training.webp",
    "insect_hive": "art/maps/insect_hive.webp",
    "japan_gate": "art/maps/japan_gate.webp",
    "jeju_coast": "art/maps/jeju_coast.webp",
    "mine": "art/maps/mine.webp",
    "monarch_battlefield": "art/maps/monarch_battlefield.webp",
    "orc_sanctum": "art/maps/orc_sanctum.webp",
    "red_gate": "art/maps/red_gate.webp",
    "subway": "art/maps/subway.webp",
    "throne_room": "art/maps/throne_room.webp",
    "urban_ruins": "art/maps/urban_ruins.webp"
  },
  "portraits": {
    "gunhee": "art/portraits/gunhee.webp",
    "haein": "art/portraits/haein.webp",
    "jinho": "art/portraits/jinho.webp",
    "jinwoo": "art/portraits/jinwoo.webp",
    "jongin": "art/portraits/jongin.webp",
    "juhee": "art/portraits/juhee.webp",
    "minbyunggu": "art/portraits/minbyunggu.webp",
    "yoonho": "art/portraits/yoonho.webp"
  },
  "props": {
    "altar": "art/props/altar.webp",
    "barricade": "art/props/barricade.webp",
    "blue_gate": "art/props/blue_gate.webp",
    "camp_tent": "art/props/camp_tent.webp",
    "chest": "art/props/chest.webp",
    "demon_brazier": "art/props/demon_brazier.webp",
    "egg_cluster": "art/props/egg_cluster.webp",
    "exit_marker": "art/props/exit_marker.webp",
    "guild_dummy": "art/props/guild_dummy.webp",
    "ice_wall": "art/props/ice_wall.webp",
    "jeju_rock": "art/props/jeju_rock.webp",
    "ore_cart": "art/props/ore_cart.webp",
    "pillar": "art/props/pillar.webp",
    "pump": "art/props/pump.webp",
    "red_gate": "art/props/red_gate.webp",
    "rescue_beacon": "art/props/rescue_beacon.webp",
    "shrine_statue": "art/props/shrine_statue.webp",
    "subway_crate": "art/props/subway_crate.webp",
    "valve": "art/props/valve.webp",
    "war_crystal": "art/props/war_crystal.webp"
  },
  "shadows": {
    "bellion": "art/shadows/bellion.webp",
    "beru": "art/shadows/beru.webp",
    "greed": "art/shadows/greed.webp",
    "igris": "art/shadows/igris.webp",
    "iron": "art/shadows/iron.webp",
    "jima": "art/shadows/jima.webp",
    "kaisel": "art/shadows/kaisel.webp",
    "shadow_infantry": "art/shadows/shadow_infantry.webp",
    "shadow_knight": "art/shadows/shadow_knight.webp",
    "shadow_mage": "art/shadows/shadow_mage.webp",
    "tank": "art/shadows/tank.webp",
    "tusk": "art/shadows/tusk.webp"
  },
  "story": {
    "arise_igris": "art/story/arise_igris.webp",
    "beru_joins": "art/story/beru_joins.webp",
    "double_dungeon_vow": "art/story/double_dungeon_vow.webp",
    "haein_challenge": "art/story/haein_challenge.webp",
    "jeju_raid": "art/story/jeju_raid.webp",
    "job_change": "art/story/job_change.webp",
    "jongin_fireline": "art/story/jongin_fireline.webp",
    "kaisel_flight": "art/story/kaisel_flight.webp",
    "monarch_finale": "art/story/monarch_finale.webp",
    "red_gate_party": "art/story/red_gate_party.webp",
    "tusk_awakens": "art/story/tusk_awakens.webp",
    "yoonho_rescue": "art/story/yoonho_rescue.webp"
  },
  "ui": {
    "health_frame": "art/ui/health_frame.webp",
    "hunter_card": "art/ui/hunter_card.webp",
    "loot_panel": "art/ui/loot_panel.webp",
    "mana_frame": "art/ui/mana_frame.webp",
    "quest_panel": "art/ui/quest_panel.webp",
    "skill_slot": "art/ui/skill_slot.webp"
  },
  "vfx": {
    "frost_fade": "art/vfx/frost_fade.webp",
    "frost_peak": "art/vfx/frost_peak.webp",
    "frost_start": "art/vfx/frost_start.webp",
    "haein_a_fade": "art/vfx/haein_a_fade.webp",
    "haein_a_peak": "art/vfx/haein_a_peak.webp",
    "haein_a_start": "art/vfx/haein_a_start.webp",
    "haein_b_fade": "art/vfx/haein_b_fade.webp",
    "haein_b_peak": "art/vfx/haein_b_peak.webp",
    "haein_b_start": "art/vfx/haein_b_start.webp",
    "hit_circle": "art/vfx/hit_circle.webp",
    "hit_cone": "art/vfx/hit_cone.webp",
    "hit_strip": "art/vfx/hit_strip.webp",
    "jinwoo_a_fade": "art/vfx/jinwoo_a_fade.webp",
    "jinwoo_a_peak": "art/vfx/jinwoo_a_peak.webp",
    "jinwoo_a_start": "art/vfx/jinwoo_a_start.webp",
    "jinwoo_b_fade": "art/vfx/jinwoo_b_fade.webp",
    "jinwoo_b_peak": "art/vfx/jinwoo_b_peak.webp",
    "jinwoo_b_start": "art/vfx/jinwoo_b_start.webp",
    "jongin_a_fade": "art/vfx/jongin_a_fade.webp",
    "jongin_a_peak": "art/vfx/jongin_a_peak.webp",
    "jongin_a_start": "art/vfx/jongin_a_start.webp",
    "jongin_b_fade": "art/vfx/jongin_b_fade.webp",
    "jongin_b_peak": "art/vfx/jongin_b_peak.webp",
    "jongin_b_start": "art/vfx/jongin_b_start.webp",
    "shadow_a_fade": "art/vfx/shadow_a_fade.webp",
    "shadow_a_peak": "art/vfx/shadow_a_peak.webp",
    "shadow_a_start": "art/vfx/shadow_a_start.webp",
    "shadow_b_fade": "art/vfx/shadow_b_fade.webp",
    "shadow_b_peak": "art/vfx/shadow_b_peak.webp",
    "shadow_b_start": "art/vfx/shadow_b_start.webp",
    "stone_fade": "art/vfx/stone_fade.webp",
    "stone_peak": "art/vfx/stone_peak.webp",
    "stone_start": "art/vfx/stone_start.webp",
    "warn_circle": "art/vfx/warn_circle.webp",
    "warn_cone": "art/vfx/warn_cone.webp",
    "warn_strip": "art/vfx/warn_strip.webp",
    "yoonho_a_fade": "art/vfx/yoonho_a_fade.webp",
    "yoonho_a_peak": "art/vfx/yoonho_a_peak.webp",
    "yoonho_a_start": "art/vfx/yoonho_a_start.webp",
    "yoonho_b_fade": "art/vfx/yoonho_b_fade.webp",
    "yoonho_b_peak": "art/vfx/yoonho_b_peak.webp",
    "yoonho_b_start": "art/vfx/yoonho_b_start.webp"
  }
};

export const ANIMATIONS = {
  "jinwoo_idle": [
    "jinwoo_idle"
  ],
  "jinwoo_walk": [
    "jinwoo_walk_a",
    "jinwoo_walk_b"
  ],
  "jinwoo_attack": [
    "jinwoo_attack_windup",
    "jinwoo_attack_hit"
  ],
  "jinwoo_evade": [
    "jinwoo_evade"
  ],
  "jinwoo_back_idle": [
    "jinwoo_back_idle"
  ],
  "jinwoo_back_walk": [
    "jinwoo_back_walk_a",
    "jinwoo_back_walk_b"
  ],
  "jinwoo_early_idle": [
    "jinwoo_early_idle"
  ],
  "jinwoo_early_walk": [
    "jinwoo_early_walk_a",
    "jinwoo_early_walk_b"
  ],
  "jinwoo_early_attack": [
    "jinwoo_early_attack_windup",
    "jinwoo_early_attack_hit"
  ],
  "jinwoo_early_evade": [
    "jinwoo_early_evade"
  ],
  "jinwoo_early_back_idle": [
    "jinwoo_early_back_idle"
  ],
  "jinwoo_early_back_walk": [
    "jinwoo_early_back_walk_a",
    "jinwoo_early_back_walk_b"
  ],
  "haein_idle": [
    "haein_idle"
  ],
  "haein_walk": [
    "haein_walk_a",
    "haein_walk_b"
  ],
  "haein_attack": [
    "haein_attack_windup",
    "haein_attack_hit"
  ],
  "haein_evade": [
    "haein_evade"
  ],
  "haein_back_idle": [
    "haein_back_idle"
  ],
  "haein_back_walk": [
    "haein_back_walk_a",
    "haein_back_walk_b"
  ],
  "jongin_idle": [
    "jongin_idle"
  ],
  "jongin_walk": [
    "jongin_walk_a",
    "jongin_walk_b"
  ],
  "jongin_attack": [
    "jongin_attack_windup",
    "jongin_attack_hit"
  ],
  "jongin_evade": [
    "jongin_evade"
  ],
  "jongin_back_idle": [
    "jongin_back_idle"
  ],
  "jongin_back_walk": [
    "jongin_back_walk_a",
    "jongin_back_walk_b"
  ],
  "yoonho_idle": [
    "yoonho_idle"
  ],
  "yoonho_walk": [
    "yoonho_walk_a",
    "yoonho_walk_b"
  ],
  "yoonho_attack": [
    "yoonho_attack_windup",
    "yoonho_attack_hit"
  ],
  "yoonho_evade": [
    "yoonho_evade"
  ],
  "yoonho_back_idle": [
    "yoonho_back_idle"
  ],
  "yoonho_back_walk": [
    "yoonho_back_walk_a",
    "yoonho_back_walk_b"
  ],
  "beast_idle": [
    "beast_idle"
  ],
  "beast_walk": [
    "beast_walk_a",
    "beast_walk_b"
  ],
  "beast_attack": [
    "beast_windup",
    "beast_hit"
  ],
  "beast_evade": [
    "beast_evade"
  ],
  "beast_back_idle": [
    "beast_back_idle"
  ],
  "beast_back_walk": [
    "beast_back_walk_a",
    "beast_back_walk_b"
  ],
  "jinwoo_a": [
    "jinwoo_a_start",
    "jinwoo_a_peak",
    "jinwoo_a_fade"
  ],
  "jinwoo_b": [
    "jinwoo_b_start",
    "jinwoo_b_peak",
    "jinwoo_b_fade"
  ],
  "haein_a": [
    "haein_a_start",
    "haein_a_peak",
    "haein_a_fade"
  ],
  "haein_b": [
    "haein_b_start",
    "haein_b_peak",
    "haein_b_fade"
  ],
  "jongin_a": [
    "jongin_a_start",
    "jongin_a_peak",
    "jongin_a_fade"
  ],
  "jongin_b": [
    "jongin_b_start",
    "jongin_b_peak",
    "jongin_b_fade"
  ],
  "yoonho_a": [
    "yoonho_a_start",
    "yoonho_a_peak",
    "yoonho_a_fade"
  ],
  "yoonho_b": [
    "yoonho_b_start",
    "yoonho_b_peak",
    "yoonho_b_fade"
  ],
  "shadow_a": [
    "shadow_a_start",
    "shadow_a_peak",
    "shadow_a_fade"
  ],
  "shadow_b": [
    "shadow_b_start",
    "shadow_b_peak",
    "shadow_b_fade"
  ],
  "stone": [
    "stone_start",
    "stone_peak",
    "stone_fade"
  ],
  "frost": [
    "frost_start",
    "frost_peak",
    "frost_fade"
  ]
};

