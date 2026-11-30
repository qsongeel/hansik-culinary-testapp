"use strict";
const EXAM_DATES = (
  "2016-01-24 2015-10-10 2015-04-04 2015-01-25 2014-10-11 2014-04-06 2014-01-26 " +
  "2013-10-12 2013-07-21 2013-04-14 2013-01-27 2012-10-20 2012-07-22 2012-04-08 2012-02-12 " +
  "2011-10-09 2011-07-31 2011-04-17 2011-02-13 2010-10-03 2010-07-11 2010-03-28 2010-01-31 " +
  "2009-09-27 2009-07-12 2009-03-29 2009-01-18 2008-10-05 2008-07-13 2008-03-30 2008-02-03 " +
  "2007-09-16 2007-07-15 2007-04-01 2007-01-28 2006-10-01 2006-07-16 2006-04-02 2006-01-22 " +
  "2005-10-02 2005-07-17 2005-04-03 2005-01-30 2004-10-10 2004-07-18 2004-04-04 2004-02-01"
).split(" ");
const paperURL = date => "https://www.cookpass.life/exams/" + date;
const SOURCE_INDEX = "https://www.cookpass.life/exams";
const CBT_INDEX = "https://www.comcbt.com/xe/ja";
const QNET = "https://www.q-net.or.kr/crf005.do?id=crf00503&jmCd=7910";
const dateLabel = date => {
  const [year,month,day] = date.split("-").map(Number);
  return year + "년 " + month + "월 " + day + "일";
};
