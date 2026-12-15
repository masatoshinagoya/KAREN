(function () {
  "use strict";

  /* --- 固定電話番号・LINE予約URL（本番差し替え用の設定値） ---
     電話番号はtel:リンク用にハイフン無しの数字のみで指定する。
     LINE_URLは公式アカウントの友だち追加/予約URLに差し替える。 */
  var CONTACT_PHONE = "07091965078";
  var LINE_URL = "https://line.me/ti/p/NjUzpa5vcm";

  var telLink = document.querySelector('[data-contact="tel"]');
  if (telLink) telLink.href = "tel:" + CONTACT_PHONE;

  var lineLink = document.querySelector('[data-contact="line"]');
  if (lineLink) lineLink.href = LINE_URL;

  /* --- モバイルナビ開閉 --- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("global-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var isOpen = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", String(!isOpen));
      toggle.setAttribute("aria-expanded", String(!isOpen));
    });
  }

  /* --- フェードスライドショー（ヒーロー / スライドバナー共通） --- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var INTERVAL_MS = 6000;

  var initFadeSlideshow = function (slides) {
    if (slides.length < 2 || reduceMotion) return;

    var current = 0;
    setInterval(function () {
      slides[current].classList.remove("is-active");
      current = (current + 1) % slides.length;
      slides[current].classList.add("is-active");
    }, INTERVAL_MS);
  };

  initFadeSlideshow(document.querySelectorAll(".hero__slide"));

  /* --- イントロバナー（PC:ドラッグ / スマホ:フリックでスライド） --- */
  var bannerSlider = document.querySelector("[data-banner-slider]");
  var bannerSlides = document.querySelectorAll(".intro-banner__slide");
  var bannerDots = document.querySelectorAll("[data-banner-dots] button");

  if (bannerSlider && bannerSlides.length > 1) {
    var bannerCurrent = 0;
    var DRAG_THRESHOLD = 40;
    var pointerStartX = 0;
    var pointerStartY = 0;

    var goToBannerSlide = function (index) {
      bannerCurrent = (index + bannerSlides.length) % bannerSlides.length;
      bannerSlides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === bannerCurrent);
      });
      bannerDots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === bannerCurrent);
      });
    };

    bannerSlider.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });

    bannerSlider.addEventListener("pointerdown", function (e) {
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
    });

    bannerSlider.addEventListener("pointerup", function (e) {
      var deltaX = e.clientX - pointerStartX;
      var deltaY = e.clientY - pointerStartY;

      // PC（マウスドラッグ）・スマホ（フリック）共通：一定量動かしたときだけスライドを切り替える
      if (Math.abs(deltaX) >= DRAG_THRESHOLD && Math.abs(deltaX) > Math.abs(deltaY)) {
        goToBannerSlide(bannerCurrent + (deltaX < 0 ? 1 : -1));
      }
    });

    bannerSlider.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        goToBannerSlide(bannerCurrent + 1);
      }
    });
    bannerDots.forEach(function (dot, i) {
      dot.addEventListener("click", function (e) {
        e.stopPropagation();
        goToBannerSlide(i);
      });
    });
  }

  /* --- スクロール演出（ポップイン・スライドイン） --- */
  var animTargets = document.querySelectorAll(".c-anim-popin, .c-anim-slidein");

  if (animTargets.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      animTargets.forEach(function (el) {
        el.classList.add("is-animated");
      });
    } else {
      var animObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-animated");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.2, rootMargin: "0px 0px -10% 0px" });

      animTargets.forEach(function (el) {
        animObserver.observe(el);
      });
    }
  }

  /* --- セラピストカード内 写真スライダー（1人3枚） --- */
  document.querySelectorAll("[data-photo-slider]").forEach(function (slider) {
    var track = slider.querySelector(".therapist-photo__track");
    var slideCount = slider.querySelectorAll(".therapist-photo__slide").length;
    var dots = slider.querySelectorAll("[data-photo-dots] button");
    var prev = slider.querySelector("[data-photo-prev]");
    var next = slider.querySelector("[data-photo-next]");
    var index = 0;

    var render = function () {
      track.style.transform = "translateX(-" + index * 100 + "%)";
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === index);
      });
    };

    var goTo = function (i) {
      index = (i + slideCount) % slideCount;
      render();
    };

    if (prev) prev.addEventListener("click", function () { goTo(index - 1); });
    if (next) next.addEventListener("click", function () { goTo(index + 1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { goTo(i); });
    });
  });

  /* --- 出勤スケジュール共通データ ---
     出勤は曜日テンプレートによる自動入力を行わず、日付ごとに手動で入力する。
     各セラピストの shifts に "YYYY-MM-DD": "12:00〜22:00" の形式で出勤日を追加する。
     shifts に記載のない日はお休み扱いとなり、表示されない。
     例: shifts: { "2026-10-18": "12:00〜22:00", "2026-10-19": "14:00〜24:00" }
     age / nickname / height / bust / waist / hip / cup はトップページの本日の出勤カードに表示する。
     cup（バストのカップ数。例: "C"）は空文字の場合は表示しない。
     配列の並び順はセラピストページ（therapist.html）の表示順に合わせる。出勤の表示は開始時間順で、同じ開始時間のときはこの順になる。 */
  var weekSchedule = [
    { name: "るな",   href: "therapist/07.html", photo: "images/therapists/07/1.jpg", age: 27, nickname: "可憐な佇まいの実力派セラピスト", height: 155, bust: 85, waist: 58, hip: 86, cup: "E", shifts: { "2026-11-05": "14:00〜17:00" } },
    { name: "かえで", href: "therapist/06.html", photo: "images/therapists/06/1.jpg", age: 32, nickname: "気品漂う美人セラピスト", height: 156, bust: 85, waist: 57, hip: 86, cup: "E", shifts: { "2026-10-24": "14:00〜22:00", "2026-10-25": "14:00〜22:00", "2026-10-26": "15:00〜24:00", "2026-10-29": "14:30〜23:30", "2026-11-06": "15:00〜24:00", "2026-11-20": "12:00〜19:00", "2026-11-21": "13:00〜23:00", "2026-12-19": "19:00〜23:00", "2026-12-20": "19:00〜23:00" } },
    { name: "さくら", href: "therapist/03.html", photo: "images/therapists/03/1.jpg", age: 28, nickname: "羽のような繊細タッチ。", height: 163, bust: 88, waist: 59, hip: 88, cup: "E", shifts: { "2026-10-18": "13:00〜21:00", "2026-10-19": "13:00〜21:00", "2026-10-22": "15:00〜22:00", "2026-10-27": "18:00〜23:00", "2026-10-28": "18:00〜23:00", "2026-11-09": "14:00〜20:00", "2026-11-12": "18:00〜22:00", "2026-11-13": "14:00〜21:00", "2026-11-15": "14:00〜21:00", "2026-11-17": "18:00〜22:30", "2026-11-18": "15:00〜20:00", "2026-11-20": "18:00〜22:00", "2026-11-25": "18:00〜23:00", "2026-11-28": "18:00〜22:00", "2026-11-30": "19:00〜23:00", "2026-12-02": "18:00〜23:00", "2026-12-05": "18:00〜23:00", "2026-12-09": "19:00〜23:00", "2026-12-10": "19:00〜23:00", "2026-12-16": "18:00〜23:00" } },
    { name: "きこ",   href: "therapist/04.html", photo: "images/therapists/04/1.png", age: 38, nickname: "体を解し、極上鼠径部へ", height: 159, bust: 83, waist: 58, hip: 84, cup: "C", shifts: { "2026-10-22": "15:00〜20:00", "2026-10-23": "11:00〜18:00", "2026-10-25": "17:00〜23:30", "2026-10-28": "18:00〜22:30", "2026-10-30": "12:00〜19:00", "2026-11-06": "12:00〜17:00", "2026-11-13": "12:00〜17:00", "2026-11-18": "18:00〜23:00", "2026-11-25": "17:00〜23:00", "2026-11-27": "11:00〜17:00", "2026-12-17": "12:00〜18:00" } },
    { name: "かな",   href: "therapist/05.html", photo: "images/therapists/05/1.png", age: 40, nickname: "美人で気さくな人柄と熟練の技", height: 158, bust: 82, waist: 57, hip: 83, cup: "", shifts: { "2026-10-23": "17:00〜20:30", "2026-10-24": "17:00〜20:30", "2026-10-27": "17:00〜21:00", "2026-10-28": "17:00〜21:00", "2026-11-03": "17:00〜21:00", "2026-11-04": "17:00〜21:00", "2026-11-11": "17:00〜21:00", "2026-11-12": "17:00〜21:00", "2026-11-14": "17:00〜22:00", "2026-11-15": "17:00〜22:00", "2026-11-17": "17:00〜22:00", "2026-11-20": "17:00〜21:00", "2026-11-21": "17:00〜21:00", "2026-11-27": "17:00〜21:00", "2026-11-28": "17:00〜21:00", "2026-12-02": "17:30〜21:00", "2026-12-03": "18:00〜23:00", "2026-12-08": "17:00〜21:00", "2026-12-09": "17:00〜21:00", "2026-12-10": "17:00〜21:00", "2026-12-16": "17:00〜22:00", "2026-12-17": "17:00〜22:00" } },
    { name: "えりか", href: "therapist/01.html", photo: "images/therapists/01/1.jpg", age: 32, nickname: "極上の癒しを提供する美人", height: 160, bust: 85, waist: 58, hip: 86, cup: "C", shifts: { "2026-10-17": "12:00〜24:00", "2026-10-18": "12:00〜22:00", "2026-10-19": "12:00〜22:00", "2026-10-20": "12:00〜22:00", "2026-10-23": "12:00〜16:00", "2026-10-24": "12:00〜18:00", "2026-10-26": "12:00〜18:00", "2026-10-29": "17:00〜22:00", "2026-10-30": "14:00〜20:00", "2026-11-03": "12:00〜19:00", "2026-11-05": "12:00〜19:00", "2026-11-09": "20:00〜23:30", "2026-11-11": "20:00〜24:00", "2026-11-14": "18:00〜24:00", "2026-11-15": "18:00〜24:00", "2026-11-18": "18:00〜23:00", "2026-11-23": "18:00〜23:00", "2026-11-25": "18:00〜23:00", "2026-12-08": "15:00〜20:00", "2026-12-09": "15:00〜22:00", "2026-12-18": "17:00〜22:00", "2026-12-19": "17:00〜22:00" } },
    { name: "みゆ",   href: "therapist/02.html", photo: "images/therapists/02/1.jpg", age: 27, nickname: "しなやかな手技で、巡りを整える。", height: 158, bust: 83, waist: 57, hip: 84, cup: "B", shifts: { "2026-10-17": "12:00〜22:00", "2026-10-18": "14:00〜22:00", "2026-10-20": "14:00〜24:00", "2026-10-22": "18:00〜23:00", "2026-10-24": "18:00〜23:00", "2026-10-25": "12:00〜19:00", "2026-10-27": "18:00〜24:00", "2026-10-28": "18:00〜24:00", "2026-10-29": "18:00〜23:00", "2026-10-31": "18:00〜23:00", "2026-11-01": "12:00〜18:00", "2026-11-05": "18:00〜23:00", "2026-11-07": "18:00〜23:00", "2026-11-08": "12:00〜17:00", "2026-11-09": "18:00〜23:00", "2026-11-12": "18:00〜23:00", "2026-11-15": "12:00〜17:00", "2026-11-21": "18:00〜23:00", "2026-11-22": "12:00〜18:00", "2026-11-26": "18:00〜24:00", "2026-12-09": "17:00〜22:00", "2026-12-12": "17:00〜22:00", "2026-12-16": "17:00〜23:00", "2026-12-18": "17:00〜23:00" } }
  ];

  // 日付を shifts のキー（"YYYY-MM-DD"）に変換する。
  var dateKeyOf = function (date) {
    var m = date.getMonth() + 1;
    var d = date.getDate();
    return date.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  };

  // 指定日の出勤時間を返す。出勤がない日は null。
  var shiftOf = function (person, date) {
    return (person.shifts && person.shifts[dateKeyOf(date)]) || null;
  };

  var weekdayLabels = ["月", "火", "水", "木", "金", "土", "日"];
  var today = new Date();
  today.setHours(0, 0, 0, 0);

  // 各日付の曜日インデックス（月=0〜日=6）。曜日ラベルの表示に使う。
  var weekdayIndexOf = function (date) {
    return date.getDay() === 0 ? 6 : date.getDay() - 1;
  };

  // "12:00〜22:00" のような文字列から開始時刻を分に変換する（並び替え用）。
  var startMinutesOf = function (timeRange) {
    var start = timeRange.split("〜")[0].split(":");
    return parseInt(start[0], 10) * 60 + parseInt(start[1], 10);
  };

  /* --- 本日の出勤（トップページ） --- */
  var todayScheduleList = document.getElementById("today-schedule-list");
  var todayScheduleDate = document.getElementById("today-schedule-date");

  if (todayScheduleList) {
    var todayIndex = weekdayIndexOf(today);
    var workingToday = weekSchedule
      .filter(function (person) {
        return shiftOf(person, today) !== null;
      })
      .sort(function (a, b) {
        return startMinutesOf(shiftOf(a, today)) - startMinutesOf(shiftOf(b, today));
      });

    todayScheduleList.innerHTML = "";

    if (workingToday.length === 0) {
      var emptyItem = document.createElement("li");
      emptyItem.className = "today-schedule__empty";
      emptyItem.textContent = "本日の出勤はお休みです。";
      todayScheduleList.appendChild(emptyItem);
    } else {
      workingToday.forEach(function (person) {
        var item = document.createElement("li");
        item.className = "today-schedule__item";

        var card = document.createElement("a");
        card.className = "today-schedule__card";
        card.href = person.href;

        var photo = document.createElement("img");
        photo.className = "today-schedule__photo";
        photo.src = person.photo;
        photo.alt = person.name;
        photo.onerror = function () {
          this.onerror = null;
          this.src = "images/therapists/no-image.png";
        };
        card.appendChild(photo);

        var info = document.createElement("span");
        info.className = "today-schedule__info";

        var name = document.createElement("span");
        name.className = "today-schedule__name";
        name.textContent = person.name;

        var age = document.createElement("span");
        age.className = "today-schedule__age";
        age.textContent = "（" + person.age + "歳）";
        name.appendChild(age);

        var nickname = document.createElement("span");
        nickname.className = "today-schedule__nickname";
        nickname.textContent = person.nickname;

        // 例: "T160 / B85（C） W58 H86"
        var profile = document.createElement("span");
        profile.className = "today-schedule__profile";
        profile.textContent =
          "T" + person.height + " / B" + person.bust + (person.cup ? "（" + person.cup + "）" : "") +
          " W" + person.waist + " H" + person.hip;

        var time = document.createElement("span");
        time.className = "today-schedule__time";
        time.textContent = shiftOf(person, today);

        info.appendChild(name);
        info.appendChild(nickname);
        info.appendChild(profile);
        info.appendChild(time);
        card.appendChild(info);

        item.appendChild(card);
        todayScheduleList.appendChild(item);
      });
    }

    if (todayScheduleDate) {
      todayScheduleDate.textContent =
        (today.getMonth() + 1) + "月" + today.getDate() + "日（" + weekdayLabels[todayIndex] + "）の出勤情報";
    }
  }

  /* --- 出勤情報（スケジュールページ／セラピストページと同じカード表示） ---
     今日から7日分の日付タブを表示し、クリック／タップで選んだ日の出勤情報に切り替える。 */
  var scheduleList = document.getElementById("schedule-list");
  var scheduleDate = document.getElementById("schedule-date");
  var scheduleDayTabs = document.getElementById("schedule-day-tabs");

  if (scheduleList && scheduleDayTabs) {
    var scheduleDates = [];
    for (var si = 0; si < 7; si++) {
      var sd = new Date(today);
      sd.setDate(today.getDate() + si);
      scheduleDates.push(sd);
    }

    var renderScheduleDay = function (dateIndex) {
      var date = scheduleDates[dateIndex];
      var weekdayIndex = weekdayIndexOf(date);

      var workingList = weekSchedule
        .filter(function (person) {
          return shiftOf(person, date) !== null;
        })
        .sort(function (a, b) {
          return startMinutesOf(shiftOf(a, date)) - startMinutesOf(shiftOf(b, date));
        });

      scheduleList.innerHTML = "";

      if (workingList.length === 0) {
        var emptyItem = document.createElement("li");
        emptyItem.className = "schedule__empty";
        emptyItem.textContent = "この日の出勤はお休みです。";
        scheduleList.appendChild(emptyItem);
      } else {
        workingList.forEach(function (person) {
          var item = document.createElement("li");
          item.className = "therapist-card";

          var photoLink = document.createElement("a");
          photoLink.className = "therapist-card__photo";
          photoLink.href = person.href;

          var photo = document.createElement("img");
          photo.src = person.photo;
          photo.alt = "セラピスト " + person.name;
          photo.onerror = function () {
            this.onerror = null;
            this.src = "images/therapists/no-image.png";
          };
          photoLink.appendChild(photo);
          item.appendChild(photoLink);

          var heading = document.createElement("h3");
          var nameLink = document.createElement("a");
          nameLink.className = "therapist-card__name-link";
          nameLink.href = person.href;
          nameLink.textContent = person.name;
          heading.appendChild(nameLink);
          item.appendChild(heading);

          var time = document.createElement("p");
          time.className = "therapist-card__time";
          time.textContent = shiftOf(person, date);
          item.appendChild(time);

          scheduleList.appendChild(item);
        });
      }

      if (scheduleDate) {
        scheduleDate.textContent =
          (date.getMonth() + 1) + "月" + date.getDate() + "日（" + weekdayLabels[weekdayIndex] + "）の出勤情報";
      }

      scheduleDayTabs.querySelectorAll(".schedule__day-tab").forEach(function (tab, i) {
        tab.classList.toggle("is-active", i === dateIndex);
        tab.setAttribute("aria-pressed", String(i === dateIndex));
      });
    };

    scheduleDayTabs.innerHTML = "";
    scheduleDates.forEach(function (date, i) {
      var weekdayIndex = weekdayIndexOf(date);

      var tab = document.createElement("button");
      tab.type = "button";
      tab.className = "schedule__day-tab";
      tab.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      if (i === 0) tab.classList.add("is-active");

      var tabDate = document.createElement("span");
      tabDate.className = "schedule__day-tab-date";
      tabDate.textContent = (date.getMonth() + 1) + "/" + date.getDate();
      tab.appendChild(tabDate);

      var tabWeekday = document.createElement("span");
      tabWeekday.className = "schedule__day-tab-weekday";
      tabWeekday.textContent = weekdayLabels[weekdayIndex];
      tab.appendChild(tabWeekday);

      tab.addEventListener("click", function () {
        renderScheduleDay(i);
      });

      scheduleDayTabs.appendChild(tab);
    });

    renderScheduleDay(0);
  }
})();
