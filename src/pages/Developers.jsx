import React, { useState } from "react";
import SideNav from "../components/SideNav";
import DateTimeDisplay from "../components/DateTimeDisplay";
import { FaLinkedin } from "react-icons/fa";
import { HiOutlineGlobeAlt } from "react-icons/hi2";
import { HiMenu } from "react-icons/hi";

export default function Developers() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };
  const developers = [
    {
      id: 1,
      name: "Adrian D. Cuarteros",
      position: "Project Manager",
      image: "./src/assets/images/developers/cuarteros-adrian.jpg",
      linkedin: "https://www.linkedin.com/in/adrian-cuarteros-596183225/",
      portfolio: "https://cuarteros-adrian-portfolio.vercel.app/"
    },
    {
      id: 2,
      name: "John Paul L. Ocampo",
      position: "Documentation Lead",
      image: "./src/assets/images/developers/ocampo-john.jpg",
      linkedin: "https://www.linkedin.com/in/ocampo-john-paul-l-85b5b831b/",
      portfolio: "https://portfolio.com"
    },
    {
      id: 3,
      name: "Dale David L. Puno",
      position: "Backend Developer",
      image: "./src/assets/images/developers/puno-dale.jpg",
      linkedin: "https://www.linkedin.com/in/dale-david-puno-1b1b732a0/",
      portfolio: "https://dale-puno-portfolio.onrender.com/"
    },
    {
      id: 4,
      name: "Gervie Anne C. Quiñal",
      position: "Backend Developer",
      image: "./src/assets/images/developers/quiñal-gervie.jpg",
      linkedin: "https://www.linkedin.com/in/gervieannequi%C3%B1al/",
      portfolio: "https://portfolio.com"
    },
    {
      id: 5,
      name: "Nicholas Andrei A. Yee",
      position: "Frontend Developer",
      image: "./src/assets/images/developers/yee-nicholas.jpg",
      linkedin: "https://www.linkedin.com/in/nicholas-andrei-yee-3a8a72233/",
      portfolio: "https://nicholasandrei-dev-portfolio.vercel.app"
    }
  ];

  const advisers = [
    {
      id: 1,
      name: "Elson T. Depano Jr.",
      position: "Information System Analyst I",
      image: "./src/assets/images/developers/depano-elson.jpg",
      linkedin: "",
      portfolio: ""
    },
    {
      id: 2,
      name: "	Christopher T. Gurion",
      position: "Computer Programmer I",
      image: "./src/assets/images/developers/gurion-christopher.jpg",
      linkedin: "",
      portfolio: ""
    }
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Side Navigation */}
      <SideNav isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full lg:ml-64">
        {/* Mobile Header with Hamburger */}
        <div className="lg:hidden mb-4 flex items-center justify-between">
          <button
            onClick={toggleMenu}
            className="text-main hover:bg-gray-200 rounded-lg p-2 transition"
            aria-label="Open menu"
          >
            <HiMenu className="text-3xl" />
          </button>
          <h1 className="text-base sm:text-lg md:text-xl font-bold text-main text-center">Developers</h1>
          <div className="w-10"></div> {/* Spacer for centering */}
        </div>

        {/* Desktop DateTime */}
        <div className="hidden lg:block mb-6">
          <DateTimeDisplay />
        </div>

        <div className="max-w-7xl mx-auto">
          <h1 className="hidden lg:block text-2xl xl:text-3xl font-bold text-main mb-6 xl:mb-8 text-center">Developers</h1>
          
          <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 md:gap-5 lg:gap-6">
            {developers.map((developer) => (
              <div
                key={developer.id}
                className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col max-w-sm mx-auto w-full"
              >
                {/* Profile Picture */}
                <div className="w-full aspect-[3/4] bg-gray-200 overflow-hidden flex-shrink-0">
                  <img
                    src={developer.image}
                    alt={developer.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Developer Info */}
                <div className="p-4 flex flex-col flex-grow">
                  <h3 className="text-base md:text-lg font-semibold text-main mb-1 leading-tight">
                    {developer.name}
                  </h3>
                  <p className="text-mainSecondary text-sm mb-3 italic flex-grow">
                    {developer.position}
                  </p>

                  {/* Buttons */}
                  <div className="flex flex-col gap-2">
                    <a
                      href={developer.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-2 bg-[#0077b5] text-white px-3 py-2 rounded-lg hover:bg-[#005885] transition-colors duration-200 text-xs font-medium"
                    >
                      <FaLinkedin className="text-base" />
                      <span>LinkedIn</span>
                    </a>
                    {developer.portfolio && 
                     developer.portfolio !== "https://portfolio.com" && 
                     developer.portfolio.trim() !== "" && (
                      <a
                        href={developer.portfolio}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 bg-main text-white px-3 py-2 rounded-lg hover:bg-mainSecondary transition-colors duration-200 text-xs font-medium"
                      >
                        <HiOutlineGlobeAlt className="text-base" />
                        <span>Portfolio</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Advisers Section */}
          <div className="mt-12 xl:mt-16">
            <h2 className="text-xl xl:text-2xl font-bold text-main mb-6 xl:mb-8 text-center">Advisers</h2>
            
            <div className="flex flex-wrap justify-center gap-4 md:gap-5 lg:gap-6">
              {advisers.map((adviser) => (
                <div
                  key={adviser.id}
                  className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col w-48 md:w-52"
                >
                  {/* Profile Picture */}
                  <div className="w-full aspect-[3/4] bg-gray-200 overflow-hidden flex-shrink-0">
                    <img
                      src={adviser.image}
                      alt={adviser.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Adviser Info */}
                  <div className="p-3 flex flex-col flex-grow">
                    <h3 className="text-sm md:text-base font-semibold text-main mb-1 leading-tight">
                      {adviser.name}
                    </h3>
                    <p className="text-mainSecondary text-xs mb-2 italic flex-grow">
                      {adviser.position}
                    </p>

                    {/* Buttons */}
                    <div className="flex flex-col gap-2">
                      {adviser.linkedin && adviser.linkedin.trim() !== "" && (
                        <a
                          href={adviser.linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-2 bg-[#0077b5] text-white px-2 py-1.5 rounded-lg hover:bg-[#005885] transition-colors duration-200 text-xs font-medium"
                        >
                          <FaLinkedin className="text-sm" />
                          <span>LinkedIn</span>
                        </a>
                      )}
                      {adviser.portfolio && 
                       adviser.portfolio !== "https://portfolio.com" && 
                       adviser.portfolio.trim() !== "" && (
                        <a
                          href={adviser.portfolio}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-2 bg-main text-white px-2 py-1.5 rounded-lg hover:bg-mainSecondary transition-colors duration-200 text-xs font-medium"
                        >
                          <HiOutlineGlobeAlt className="text-sm" />
                          <span>Portfolio</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
