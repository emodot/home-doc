import { useState } from "react";
import { ReactComponent as Check1 } from "assets/icons/pricing-check-1.svg";
import { ReactComponent as Check2 } from "assets/icons/pricing-check-2.svg";
import Button from "components/Inputs/Button";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { fadeIn } from "variants.js";
import { usePricing } from "store/PricingProvider";
import { formatNaira } from "utils/formatMoney";
import { PlanIcon } from "components/PlansAndPricing/PlanIcon";
import PlanFeaturesModal from "components/PlansAndPricing/PlanFeaturesModal";

const PREVIEW_COUNT = 5;
const SKELETON_CARDS = 4;

// Placeholder cards that mirror the real plan card layout while plans load.
function PlanCardSkeleton() {
  const bar = "bg-[#E9EAE8] rounded-full";
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl shadow-sm p-[25px] flex flex-col h-full bg-[#F9F9F8] animate-pulse"
    >
      <div className="border-b-[0.5px] border-b-[#DFE2E2] pb-[20px] mb-[10px]">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-[#E9EAE8]" />
          <div className={`h-4 w-24 ${bar}`} />
        </div>
        <div className={`mt-4 h-9 w-36 ${bar}`} />
        <div className={`mt-3 h-3.5 w-[80%] ${bar}`} />
        <div className={`mt-2 h-3.5 w-[55%] ${bar}`} />
      </div>
      <ul className="mt-6 space-y-5 flex-grow">
        {[72, 88, 64, 80, 58].map((w, i) => (
          <li key={i} className="flex items-center gap-4">
            <div className="h-5 w-5 shrink-0 rounded-full bg-[#E9EAE8]" />
            <div className={`h-3.5 ${bar}`} style={{ width: `${w}%` }} />
          </li>
        ))}
      </ul>
      <div className="mt-[40px] h-[40px] w-full rounded-full bg-[#F1DCC4]" />
    </div>
  );
}

export default function PricingPlans({ selectPlan }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isRequestPage = location.pathname.includes("request");
  const [modalPlan, setModalPlan] = useState(null);
  const { plans, loading, error } = usePricing();

  const wrapperClass = `bg-white px-4 sm:px-6 lg:px-8 ${
    isRequestPage ? "py-[30px]" : "py-16"
  }`;

  if (loading) {
    return (
      <div className={wrapperClass} role="status" aria-live="polite">
        <span className="sr-only">Loading plans…</span>
        <div className="max-w-7xl mx-auto grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: SKELETON_CARDS }).map((_, i) => (
            <PlanCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white py-16 text-center">
        <p className="font-publica_sans_l text-16 text-error">
          We couldn’t load our plans right now. Please refresh and try again.
        </p>
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      <div className="max-w-7xl mx-auto grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan, idx) => (
          <motion.div
            key={plan.id}
            className={`rounded-2xl shadow-sm p-[25px] flex flex-col h-full ${
              plan.highlight
                ? "bg-brand_secondary text-white relative"
                : "bg-[#F9F9F8] text-neutral-900"
            }`}
            variants={fadeIn("up", 0.2 + idx * 0.2)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
          >
            <div className="flex flex-col flex-grow">
              <div className="border-b-[0.5px] border-b-[#DFE2E2] pb-[20px] mb-[10px]">
                <div className="flex justify-between items-center">
                  <h3
                    className={`text-[16px] font-publica_sans_r ${
                      plan.highlight ? "text-white" : "text-black"
                    } flex items-center gap-2`}
                  >
                    <PlanIcon icon={plan.icon} />
                    {plan.name}
                  </h3>
                  {plan.highlight && (
                    <span className="bg-[#DAFFDD] text-[#3AD848] text-[12px] font-publica_sans_r px-3 py-1 rounded-full">
                      Best Plan
                    </span>
                  )}
                </div>
                <p
                  className={`mt-2 text-[36px] md:text-[30px] lgm:text-[36px] font-publica_sans_m ${
                    plan.highlight ? "text-white" : "text-black"
                  }`}
                >
                  {formatNaira(plan.priceKobo)}
                  <span
                    className={`ml-[10px] text-[16px] font-publica_sans_l ${
                      plan.highlight ? "text-[#FFFFFFB2]" : "text-[#000000B2]"
                    }`}
                  >
                    {plan.period}
                  </span>
                </p>
                <p
                  className={`mt-1 lgm:text-[16px] text-[14px] font-publica_sans_l ${
                    plan.highlight ? "text-[#FFFFFFB2]" : "text-[#000000B2]"
                  } w-[80%]`}
                >
                  Best for: {plan.bestFor}
                </p>
              </div>
              <ul className="mt-6 space-y-5">
                {plan.features.slice(0, PREVIEW_COUNT).map((feature, i) => (
                  <li key={i} className="flex items-center gap-4">
                    <div className="w-[1.5rem]">
                      {plan.highlight ? <Check2 /> : <Check1 />}
                    </div>
                    <span
                      className={`text-[16px] font-publica_sans_l ${
                        plan.highlight ? "text-white" : "text-black"
                      }`}
                    >
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>
              {plan.features.length > PREVIEW_COUNT && (
                <button
                  type="button"
                  onClick={() => setModalPlan(plan)}
                  className={`mt-5 text-[14px] font-publica_sans_l underline underline-offset-2 text-left ${
                    plan.highlight ? "text-white" : "text-black"
                  }`}
                >
                  See all {plan.features.length} features
                </button>
              )}
            </div>
            <Button
              name={`${isRequestPage ? "Select Plan" : "Get Started"}`}
              theme={"primary"}
              className={"w-full mt-[40px]"}
              onClick={() => {
                isRequestPage ? selectPlan(plan.name) : navigate("/request");
              }}
            />
          </motion.div>
        ))}
      </div>
      <PlanFeaturesModal plan={modalPlan} onClose={() => setModalPlan(null)} />
    </div>
  );
}
