"use client";
import Image from "next/image";
import Link from "next/link";
import LOGOACS from "../../../public/logoacs.png";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import YouTubeIcon from "@mui/icons-material/YouTube";
import { ICurriculum } from "@/features/curriculum/domain/curriculum";
import { useMasterData } from "@/features/master-data/client";

interface FooterProps {
  curriculums?: ICurriculum[];
}
export const Footer = ({ curriculums = [] }: FooterProps) => {
  const { data: masterData } = useMasterData();
  const newsCategories = [
    "ANNOUNCEMENT",
    "STUDENT_ACHIEVEMENT",
    "STUDENT_ACTIVITY",
  ]
    .map((code) =>
      masterData?.newsCategories.find((category) => category.code === code),
    )
    .filter((category) => category !== undefined);
  const linkIcons = [
    {
      icon: <FacebookIcon />,
      href: "https://www.facebook.com/profile.php?id=100086247692906",
    },
    {
      icon: <InstagramIcon />,
      href: "https://www.instagram.com/dek_warmkid/",
    },
    {
      icon: <YouTubeIcon />,
      href: "https://www.youtube.com/@ACSOfficial_KMUTT",
    },
  ];

  return (
    <div className="bg-primary01 mt-0 px-6 py-8 text-white md:px-12">
      <div className="flex flex-col flex-wrap gap-4 lg:flex-row">
        <div className="flex w-full flex-col items-start md:flex-row lg:flex-1">
          <div className="flex min-w-[120px] flex-col gap-4 pb-5">
            <Image src={LOGOACS} alt="ACS Logo" width={107} height={96.12} />
            <div className="flex items-center gap-x-4">
              {linkIcons.map((link, index) => (
                <Link
                  key={index}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {link.icon}
                </Link>
              ))}
            </div>
          </div>

         <div className="w-full md:ml-10 md:flex-1">
          <h4 className="text-secondary01 mb-2 font-bold">ติดต่อเรา</h4>
          <h5 className="text-neutral01 leading-relaxed break-words">
            <p>ภาควิชาคณิตศาสตร์ คณะวิทยาศาสตร์</p>
            <p>มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี</p>
            <p>126 ถนนประชาอุทิศ แขวงบางมด เขตทุ่งครุ กรุงเทพฯ 10140</p>
            <p>โทรศัพท์ 02 470 8822, 02 470 9585</p>
            <p>โทรสาร 02 428 4025</p>
          </h5>
        </div>

        <div className="flex w-full flex-wrap gap-4 overflow-hidden break-words lg:flex-[2]">
          <div className="flex min-w-[100px] flex-1 flex-col gap-2">
            <Link href="https://admission.kmutt.ac.th/">
              <h4 className="text-secondary01 font-bold">สมัครเรียน</h4>
            </Link>
            <Link href="/curriculum">
              <h4 className="text-secondary01 font-bold">หลักสูตร</h4>
            </Link>
            {curriculums.map((item) => (
              <Link
                key={item.id}
                href={item.documentURL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <h5 className="text-neutral01 hover:text-secondary01 transition-colors">
                  {item.title}
                </h5>
              </Link>
            ))}
          </div>

          <div className="flex min-w-[150px] flex-1 flex-col gap-2">
            <h4 className="text-secondary01 font-bold whitespace-nowrap">
              ข่าวสารและกิจกรรม
            </h4>
            {newsCategories.map((category) => (
              <Link
                key={category.id}
                href={`/news?category=${encodeURIComponent(category.name)}&page=1&pageSize=12&newsCategoryId=${category.id}`}
              >
                <h5 className="text-neutral01">{category.name}</h5>
              </Link>
            ))}
          </div>

          <div className="flex min-w-[120px] flex-1 flex-col gap-2">
            {/*
                         <Link
                            href="#"*/}
            <h4 className="text-secondary01 font-bold whitespace-nowrap">
              ผลงานนักศึกษา
            </h4>
            {/* </Link>
                         <Link
                            href="#" */}
            <h4 className="text-secondary01 font-bold">ทำเนียบรุ่น</h4>
            {/* </Link>
                         <Link
                            href="#" */}
            <h4 className="text-secondary01 font-bold">เกี่ยวกับเรา</h4>
            {/* </Link>
                         <Link
                            href="#" */}
            <h5 className="text-neutral01">คณาจารย์</h5>
            {/* </Link>
                         <Link
                            href="#" */}
            <h5 className="text-neutral01">ประวัติสาขา</h5>
            {/* </Link>
                         <Link
                            href="#" */}
            <h5 className="text-neutral01">บรรยากาศในสาขา</h5>
            {/* </Link> */}
          </div>

          <div className="flex min-w-[220px] flex-1 flex-col gap-2">
            <h4 className="text-secondary01 font-bold whitespace-nowrap">
              เว็บไซต์หลักของมหาวิทยาลัย
            </h4>
            <Link
              href="https://www.leb2.org/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">LEB2</h5>
            </Link>
            <Link
              href="https://sinfo.kmutt.ac.th/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">New Acis</h5>
            </Link>
            <Link
              href="https://www.kmutt.ac.th/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">มหาวิทยาลัย</h5>
            </Link>
            <Link
              href="https://sola.pr.kmutt.ac.th/homesola/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">Sola.Kmutt</h5>
            </Link>
            <Link
              href="https://science.kmutt.ac.th/%e0%b8%aa%e0%b8%b3%e0%b8%99%e0%b8%b1%e0%b8%81%e0%b8%87%e0%b8%b2%e0%b8%99%e0%b8%84%e0%b8%93%e0%b8%9a%e0%b8%94%e0%b8%b5%e0%b8%af/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">สำนักงานคณบดี</h5>
            </Link>
            <Link
              href="https://math.kmutt.ac.th/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h5 className="text-neutral01">ภาควิชาคณิตศาสตร์</h5>
            </Link>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};
