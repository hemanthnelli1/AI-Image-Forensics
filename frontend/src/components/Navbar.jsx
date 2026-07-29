import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import BrandMark from "./BrandMark";

function Navbar() {
  const navItems = [
    { title: "Dashboard", path: "/" },
    { title: "History", path: "/history" },
    { title: "Reports", path: "/report" },
  ];

  return (
    <motion.nav
      className="navbar"
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="navbar-logo">
        <BrandMark size={20} />
        <span>AI Image Forensics</span>
      </div>

      <div className="navbar-links">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            {item.title}
          </NavLink>
        ))}
      </div>
    </motion.nav>
  );
}

export default Navbar;
