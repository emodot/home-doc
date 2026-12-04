import SEO from "../../components/SEO";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { fadeIn } from "variants.js";
import { ReactComponent as Edit } from "assets/icons/edit-icon-orange.svg";
import Button from "components/Inputs/Button";
import { useNavigate } from "react-router-dom";
import { ReactComponent as Check1 } from "assets/icons/pricing-check-1.svg";
import { ReactComponent as Check2 } from "assets/icons/pricing-check-2.svg";
import { usePricing } from "store/PricingProvider";
import { PlanIcon } from "components/PlansAndPricing/PlanIcon";
import { formatNaira } from "utils/formatMoney";
import Spinner from "components/Spinner";
import { get4rmLocal } from "store/localStore";
import ProfileInfo from "components/Request/ProfileInfo";
import SuccessComponent from "components/SuccessComponent";
import { saveCareRequest } from "services/apiService";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { validateRequest } from "utils/validateRequest";

// Paystack inline script loader
const loadPaystackScript = () => {
  return new Promise((resolve) => {
    if (window.PaystackPop) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

const Review = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const navigate = useNavigate();
  const fromStore = get4rmLocal("requestData");
  const [loading, setLoading] = useState(false);
  const [payError, setPayError] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const { plans, loading: plansLoading } = usePricing();

  // Find selected plan details
  const selectedPlan = plans?.find((plan) => plan.name === fromStore?.plan);

  // The plan is priced per person, so charge once per beneficiary.
  const peopleCount =
    fromStore?.requestFor === "For myself"
      ? 1
      : Math.max(fromStore?.beneficiaryInfo?.length || 0, 1);
  const totalKobo = (selectedPlan?.priceKobo || 0) * peopleCount;

  // Get user email for payment
  const getUserEmail = () => {
    // Try to get from personalDetails or personalInfo
    return (
      fromStore?.personalDetails?.email ||
      fromStore?.personalInfo?.email ||
      fromStore?.email ||
      ""
    );
  };

  // Paystack public key (replace with your real key in production)
  const PAYSTACK_KEY = process.env.REACT_APP_PAYSTACK_PUBLIC_KEY;  
  // console.log('paystack key', PAYSTACK_KEY);

  const handlePaystackPayment = async () => {
    setPayError(null);

    // Re-check the saved details: Paystack refuses to open with an invalid
    // email, and the API rejects bad data after the customer has paid.
    const problem = validateRequest(fromStore);
    if (problem) {
      setPayError(`${problem} Use the Back button to edit your details.`);
      toast.error(problem);
      return;
    }

    setLoading(true);
    const loaded = await loadPaystackScript();
    if (!loaded) {
      setPayError("Unable to load payment gateway. Please try again.");
      setLoading(false);
      return;
    }

    const amount = totalKobo;
    const email = getUserEmail();

    if (!email) {
      setPayError("No email found for payment. Please update your details.");
      setLoading(false);
      return;
    }

    if (!amount || isNaN(amount)) {
      setPayError("Invalid plan amount. Please select a valid plan.");
      setLoading(false);
      return;
    }


    // Get user details - handle both request types
    const firstName = fromStore?.personalDetails?.firstName || fromStore?.personalInfo?.firstName || "";
    const lastName = fromStore?.personalDetails?.lastName || fromStore?.personalInfo?.lastName || "";
    const phoneNumber = fromStore?.personalDetails?.phoneNumber || fromStore?.personalInfo?.phoneNumber || "";

    // Generate unique reference
    const paymentRef = "HDOC_" + Date.now() + "_" + Math.floor(Math.random() * 10000);

    // Prepare Paystack config
    const paystackConfig = {
      key: PAYSTACK_KEY,
      email: email,
      amount: amount,
      currency: "NGN",
      ref: paymentRef,
    };

    // Add optional fields only if they have values
    if (firstName) paystackConfig.firstname = firstName;
    if (lastName) paystackConfig.lastname = lastName;
    if (phoneNumber) paystackConfig.phone = phoneNumber.replace(/[\s-]/g, "");

    // Add metadata only if plan exists
    if (selectedPlan?.name) {
      paystackConfig.metadata = {
        custom_fields: [
          {
            display_name: "Plan",
            variable_name: "plan",
            value: selectedPlan.name,
          },
        ],
      };
    }

    // Add callback and onClose to config
    paystackConfig.callback = function (response) {
      // Paystack callback should be synchronous, handle async work separately
      setLoading(true);

      // The backend independently re-verifies this reference with Paystack
      // before saving anything, so we only pass it along here.
      saveCareRequest(fromStore, response.reference)
        .then((result) => {
          if (result.success) {
            // Clear localStorage after successful save
            localStorage.removeItem("requestData");
            setLoading(false);
            setShowSuccess(true);
            toast.success("Payment successful! Your request has been submitted.");
          } else {
            setLoading(false);
            setPayError(
              "Payment successful but failed to save your request. Please contact support with reference: " +
                response.reference
            );
            toast.error("Payment successful but failed to save request. Please contact support.");
          }
        })
        .catch((error) => {
          console.error("Error saving care request:", error);
          setLoading(false);
          setPayError(
            "Payment successful but an error occurred. Please contact support with reference: " +
              response.reference
          );
          toast.error("Payment successful but an error occurred. Please contact support.");
        });
    };

    paystackConfig.onClose = function () {
      setLoading(false);
      setPayError("Payment window was closed. Please try again.");
      toast.info("Payment was cancelled. You can try again.");
    };

    try {
      // Verify PaystackPop is available
      if (!window.PaystackPop || typeof window.PaystackPop.setup !== 'function') {
        throw new Error('Paystack script not loaded properly');
      }

      const handler = window.PaystackPop.setup(paystackConfig);
      
      if (!handler || typeof handler.openIframe !== 'function') {
        throw new Error('Failed to initialize Paystack handler');
      }

      handler.openIframe();
    } catch (error) {
      console.error('Paystack setup error:', error);
      setLoading(false);
      setPayError(`Payment initialization failed: ${error.message}. Please refresh and try again.`);
      toast.error('Failed to initialize payment. Please try again.');
    }
  };

  return (
    <>
      <ToastContainer position="top-right" autoClose={3000} />
      <SEO
        title="Request Caregiver - Home Doc"
        description="Home Doc provides compassionate, reliable, and personalized elderly care services that promote comfort, independence, and peace of mind"
        name="Home Doc - Caring for the Ones Who Once Cared for Us"
        type="website"
      />
      {plansLoading ? (
        <div className="flex justify-center py-[6rem]">
          <Spinner />
        </div>
      ) : showSuccess ? (
        <motion.div>
          <SuccessComponent />
        </motion.div>
      ) : (
        <motion.div
          variants={fadeIn("", 0.2)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="lgm:w-[90%] w-full"
        >
          <div>
            <div>
              <p className="text-[24px] leading-[24px] font-publica_sans_r mb-4">
                Review your request
              </p>
            </div>
            <div className="mt-[4rem]">
              <div className="flex justify-between items-center">
                <motion.p
                  variants={fadeIn("up", 0.6)}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="text-[16px] leading-[20px] font-publica_sans_l"
                >
                  Selected Plan
                </motion.p>
                <div
                  className="flex space-x-3 items-center cursor-pointer"
                  onClick={() => {
                    fromStore.requestFor === "For myself"
                      ? navigate("/request/personal?selectPlan=true")
                      : navigate("/request/elderly-one?selectPlan=true");
                  }}
                >
                  <p className="font-publica_sans_r text-[14px] text-brand_primary">
                    Change Plan
                  </p>
                  <Edit />
                </div>
              </div>
              <div className="mt-8 mb-[4rem]">
                {(plans || [])
                  .filter((plan) => plan.name === fromStore?.plan)
                  .map((plan, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl shadow-sm p-[35px] flex flex-col h-fit ${
                        plan.highlight
                          ? "bg-brand_secondary text-white relative"
                          : "bg-[#F9F9F8] text-neutral-900"
                      }`}
                    >
                      <div>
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
                                plan.highlight
                                  ? "text-[#FFFFFFB2]"
                                  : "text-[#000000B2]"
                              }`}
                            >
                              {plan.period}
                            </span>
                          </p>
                          <p
                            className={`mt-1 lgm:text-[16px] text-[14px] font-publica_sans_l ${
                              plan.highlight
                                ? "text-[#FFFFFFB2]"
                                : "text-[#000000B2]"
                            } w-[80%]`}
                          >
                            Best for: {plan.bestFor}
                          </p>
                        </div>
                        <ul className="mt-6 space-y-5">
                          {plan.features.map((feature, i) => (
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
                      </div>
                    </div>
                  ))}
              </div>
              <ProfileInfo data={fromStore} />

              {selectedPlan && (
                <div className="mt-[3rem] rounded-2xl bg-[#F9F9F8] p-6 flex justify-between items-center gap-4">
                  <div>
                    <p className="text-[14px] font-publica_sans_l text-[#000000B2]">
                      Total to pay
                    </p>
                    {peopleCount > 1 && (
                      <p className="mt-1 text-[14px] font-publica_sans_l text-[#000000B2]">
                        {formatNaira(selectedPlan.priceKobo)} × {peopleCount}{" "}
                        beneficiaries
                      </p>
                    )}
                  </div>
                  <p className="text-[24px] font-publica_sans_m text-black whitespace-nowrap">
                    {formatNaira(totalKobo)}
                  </p>
                </div>
              )}

              <div className="mt-[2rem] w-full flex space-x-4 mb-[2rem]">
                <div>
                  <Button
                    name={"Back"}
                    theme={"transparent"}
                    textClassName="sm:text-14 !text-12"
                    className="!w-[100px] xs:w-auto sm:mb-6 mb-2"
                    onClick={() => window.history.back()}
                  />
                </div>
                <div className="w-full">
                  <Button
                    name={loading ? "Processing..." : "Proceed to Payment"}
                    theme={"primary"}
                    textClassName="sm:text-14 !text-12"
                    className="!w-full xs:w-auto sm:mb-6 mb-2"
                    onClick={handlePaystackPayment}
                    disabled={loading}
                  />
                  {payError && (
                    <div className="text-red-500 text-[14px] mt-2">
                      {payError}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </>
  );
};

export default Review;
